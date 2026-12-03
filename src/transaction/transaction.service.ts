import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository, SelectQueryBuilder } from 'typeorm';
import { IPaginated } from '../common/types/paginated.type';
import { Product } from '../product/entities/product.entity';
import { ProductStatus } from '../product/enums/product-status.enum';
import { toGeoJson } from '../product/interfaces/geo.interface';
import { ProductService } from '../product/product.service';
import { User } from '../user/entities/user.entity';
import { ValidRoles } from '../user/enums/valid-roles.enum';
import { AdminTransactionsArgs } from './args/admin-transactions.args';
import { TransactionsArgs } from './args/transactions.args';
import { Transaction } from './entities/transaction.entity';
import { TransactionRole } from './enums/transaction-role.enum';
import { TransactionStatus } from './enums/transaction-status.enum';
import { ConfirmPointInput } from './inputs/confirm-point.input';
import { CreateTransactionInput } from './inputs/create-transaction.input';

/**
 * Transiciones que acepta updateTransactionStatus. AGREED_POINT no aparece
 * como destino: a ese estado solo se llega con confirmMeetingPoint, que exige
 * el punto y la fecha. COMPLETED y CANCELLED son finales.
 */
export const ALLOWED_TRANSITIONS: Readonly<
  Record<TransactionStatus, readonly TransactionStatus[]>
> = {
  [TransactionStatus.PENDING]: [TransactionStatus.CANCELLED],
  [TransactionStatus.AGREED_POINT]: [
    TransactionStatus.COMPLETED,
    TransactionStatus.CANCELLED,
  ],
  [TransactionStatus.COMPLETED]: [],
  [TransactionStatus.CANCELLED]: [],
};

/** Estados desde los que se puede confirmar (o reprogramar) el encuentro. */
const CAN_CONFIRM_POINT: readonly TransactionStatus[] = [
  TransactionStatus.PENDING,
  TransactionStatus.AGREED_POINT,
];

/** Código de PostgreSQL para una violación de restricción UNIQUE. */
const UNIQUE_VIOLATION = '23505';

/** Reglas de negocio de las transacciones (módulo 2). */
@Injectable()
export class TransactionService {
  private readonly logger = new Logger(TransactionService.name);

  constructor(
    @InjectRepository(Transaction)
    protected readonly transactionRepository: Repository<Transaction>,
    private readonly productService: ProductService,
  ) {}

  // ───────────────────────── Consultas ─────────────────────────

  /**
   * Transacciones en las que participa el usuario, de la más reciente a la
   * más antigua. Se puede filtrar por estado y por papel (comprador o vendedor).
   */
  async findMine(
    user: User,
    args: TransactionsArgs,
  ): Promise<IPaginated<Transaction>> {
    const qb = this.transactionRepository.createQueryBuilder('t');

    if (args.role === TransactionRole.BUYER) {
      qb.where('t.buyerId = :userId', { userId: user.id });
    } else if (args.role === TransactionRole.SELLER) {
      qb.where('t.sellerId = :userId', { userId: user.id });
    } else {
      qb.where('(t.buyerId = :userId OR t.sellerId = :userId)', {
        userId: user.id,
      });
    }

    if (args.status) {
      qb.andWhere('t.status = :status', { status: args.status });
    }

    return this.paginate(qb, args);
  }

  /**
   * Detalle de una transacción. Solo la ven sus participantes y el ADMIN
   * (FORBIDDEN para los demás); NOT_FOUND si no existe.
   */
  async findOneForUser(id: string, user: User): Promise<Transaction> {
    const transaction = await this.getOrFail(id);
    this.assertCanView(transaction, user);
    return transaction;
  }

  /** Consulta administrativa: todas las transacciones, con filtros. */
  findAllAdmin(args: AdminTransactionsArgs): Promise<IPaginated<Transaction>> {
    const qb = this.transactionRepository.createQueryBuilder('t');

    if (args.status) {
      qb.andWhere('t.status = :status', { status: args.status });
    }
    if (args.productId) {
      qb.andWhere('t.productId = :productId', { productId: args.productId });
    }
    if (args.userId) {
      qb.andWhere('(t.buyerId = :userId OR t.sellerId = :userId)', {
        userId: args.userId,
      });
    }

    return this.paginate(qb, args);
  }

  // ───────────────────────── Ciclo de vida ─────────────────────────

  /**
   * El comprador inicia una transacción sobre un producto y lo reserva.
   *
   * - Producto inexistente o retirado → NOT_FOUND.
   * - Producto propio → FORBIDDEN.
   * - Producto ya reservado o vendido → CONFLICT.
   *
   * La reserva es un UPDATE condicional (`WHERE status = 'AVAILABLE'`) dentro
   * de la misma transacción de base de datos que el INSERT: si dos compradores
   * lo intentan a la vez, solo uno lo reserva. El índice único
   * `UQ_transaction_active_product` cubre el mismo caso desde la base.
   */
  async create(
    buyer: User,
    input: CreateTransactionInput,
  ): Promise<Transaction> {
    const saved = await this.runInTransaction(async (manager) => {
      const product = await manager.findOneBy(Product, {
        id: input.productId,
      });

      if (!product || product.status === ProductStatus.REMOVED) {
        throw new NotFoundException(
          `Product with id ${input.productId} not found`,
        );
      }
      if (product.sellerId === buyer.id) {
        throw new ForbiddenException('No puedes comprar tu propio producto');
      }

      const reserved = await manager.update(
        Product,
        { id: product.id, status: ProductStatus.AVAILABLE },
        { status: ProductStatus.RESERVED },
      );
      if (!reserved.affected) {
        throw new ConflictException(
          `El producto no está disponible (estado ${product.status})`,
        );
      }

      const transaction = manager.create(Transaction, {
        productId: product.id,
        buyerId: buyer.id,
        sellerId: product.sellerId,
        status: TransactionStatus.PENDING,
        message: input.message ?? null,
      });
      return {
        transaction: await manager.save(transaction),
        neighborhoodId: product.neighborhoodId,
      };
    });

    // El producto salió del catálogo: la caché del feed ya no es válida.
    this.productService.invalidateFeedCache(saved.neighborhoodId);
    return saved.transaction;
  }

  /**
   * Cambia el estado de una transacción. Pueden hacerlo sus participantes y
   * el ADMIN (FORBIDDEN para los demás).
   *
   * - Una transición que no está en ALLOWED_TRANSITIONS → BAD_USER_INPUT.
   * - COMPLETED marca el producto como vendido (SOLD) y registra las
   *   confirmaciones de entrega de ambos participantes.
   * - CANCELLED devuelve el producto al catálogo (AVAILABLE).
   */
  async updateStatus(
    id: string,
    user: User,
    status: TransactionStatus,
  ): Promise<Transaction> {
    const transaction = await this.getOrFail(id);
    this.assertCanModify(transaction, user);
    this.assertTransition(transaction.status, status);

    const neighborhoodId = await this.runInTransaction(async (manager) => {
      const now = new Date();
      const changes: Partial<Transaction> =
        status === TransactionStatus.COMPLETED
          ? { status, sellerConfirmedAt: now, buyerConfirmedAt: now }
          : { status };

      // Condicional al estado leído: si otra petición lo cambió entretanto,
      // no se pisa su cambio.
      const updated = await manager.update(
        Transaction,
        { id, status: transaction.status },
        changes,
      );
      if (!updated.affected) {
        throw new ConflictException(
          'La transacción cambió mientras se procesaba; vuelve a consultarla',
        );
      }

      const productStatus =
        status === TransactionStatus.COMPLETED
          ? ProductStatus.SOLD
          : ProductStatus.AVAILABLE;
      await manager.update(
        Product,
        { id: transaction.productId, status: ProductStatus.RESERVED },
        { status: productStatus },
      );

      const product = await manager.findOneBy(Product, {
        id: transaction.productId,
      });
      return product?.neighborhoodId;
    });

    if (neighborhoodId) {
      this.productService.invalidateFeedCache(neighborhoodId);
    }
    return this.getOrFail(id);
  }

  /**
   * Un participante confirma el punto y la fecha de encuentro; la transacción
   * pasa a AGREED_POINT. Se puede volver a llamar para reprogramar mientras no
   * esté completada ni cancelada (si no, BAD_USER_INPUT).
   */
  async confirmMeetingPoint(
    id: string,
    user: User,
    input: ConfirmPointInput,
  ): Promise<Transaction> {
    const transaction = await this.getOrFail(id);

    if (!this.isParticipant(transaction, user)) {
      throw new ForbiddenException(
        'Solo el comprador o el vendedor pueden acordar el punto de encuentro',
      );
    }
    if (!CAN_CONFIRM_POINT.includes(transaction.status)) {
      throw new BadRequestException(
        `No se puede acordar el encuentro de una transacción ${transaction.status}`,
      );
    }

    transaction.meetingPoint = toGeoJson(input.point);
    transaction.meetingAt = input.meetingAt;
    transaction.proposedById = user.id;
    transaction.agreedAt = new Date();
    transaction.status = TransactionStatus.AGREED_POINT;

    return this.transactionRepository.save(transaction);
  }

  // ───────────────────────── Permisos ─────────────────────────

  /** Solo los participantes y el ADMIN pueden cambiar el estado. */
  assertCanModify(transaction: Transaction, user: User): void {
    if (!this.isParticipant(transaction, user) && !this.isAdmin(user)) {
      throw new ForbiddenException(
        'Solo los participantes de la transacción o un ADMIN pueden modificarla',
      );
    }
  }

  /** BAD_USER_INPUT si la transición no está permitida. */
  assertTransition(from: TransactionStatus, to: TransactionStatus): void {
    if (!ALLOWED_TRANSITIONS[from].includes(to)) {
      throw new BadRequestException(`Transición inválida: de ${from} a ${to}`);
    }
  }

  /** ¿El usuario es comprador o vendedor de la transacción? */
  isParticipant(transaction: Transaction, user: User): boolean {
    return transaction.buyerId === user.id || transaction.sellerId === user.id;
  }

  /** ¿El usuario es el superadmin? */
  isAdmin(user: User): boolean {
    return user.role.includes(ValidRoles.ADMIN);
  }

  /** Solo los participantes y el ADMIN pueden ver una transacción. */
  assertCanView(transaction: Transaction, user: User): void {
    if (!this.isParticipant(transaction, user) && !this.isAdmin(user)) {
      throw new ForbiddenException(
        'Solo los participantes de la transacción o un ADMIN pueden verla',
      );
    }
  }

  // ───────────────────────── Helpers ─────────────────────────

  /** NOT_FOUND si la transacción no existe. */
  protected async getOrFail(id: string): Promise<Transaction> {
    const transaction = await this.transactionRepository.findOneBy({ id });
    if (!transaction) {
      throw new NotFoundException(`Transaction with id ${id} not found`);
    }
    return transaction;
  }

  /**
   * Ejecuta el trabajo en una transacción de base de datos y traduce los
   * errores que no son HTTP: una violación de UNIQUE es CONFLICT y el resto,
   * un error interno registrado en el log.
   */
  private async runInTransaction<T>(
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.transactionRepository.manager.transaction(work);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (
        typeof error === 'object' &&
        error !== null &&
        (error as { code?: string }).code === UNIQUE_VIOLATION
      ) {
        throw new ConflictException(
          'El producto ya tiene una transacción activa',
        );
      }
      this.logger.error(
        'Error inesperado en una transacción',
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Unexpected error, check server logs',
      );
    }
  }

  private async paginate(
    qb: SelectQueryBuilder<Transaction>,
    args: { page: number; limit: number; skip: number },
  ): Promise<IPaginated<Transaction>> {
    const [items, total] = await qb
      .orderBy('t.createdAt', 'DESC')
      // El id desempata para que paginar no repita ni omita filas.
      .addOrderBy('t.id', 'ASC')
      .skip(args.skip)
      .take(args.limit)
      .getManyAndCount();
    return { items, total, page: args.page, limit: args.limit };
  }
}
