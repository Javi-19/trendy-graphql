import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { IPaginated } from '../common/types/paginated.type';
import { User } from '../user/entities/user.entity';
import { ValidRoles } from '../user/enums/valid-roles.enum';
import { AdminTransactionsArgs } from './args/admin-transactions.args';
import { TransactionsArgs } from './args/transactions.args';
import { Transaction } from './entities/transaction.entity';
import { TransactionRole } from './enums/transaction-role.enum';

/** Reglas de negocio de las transacciones (módulo 2). */
@Injectable()
export class TransactionService {
  constructor(
    @InjectRepository(Transaction)
    protected readonly transactionRepository: Repository<Transaction>,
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

  // ───────────────────────── Permisos ─────────────────────────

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
