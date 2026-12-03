import {
  Args,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { NotFoundException } from '@nestjs/common';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { IdArgs } from '../common/args/id.args';
import { Loaders } from '../common/loaders/loaders.decorator';
import type { Loaders as LoadersType } from '../common/loaders/loaders.service';
import { IPaginated } from '../common/types/paginated.type';
import { Product } from '../product/entities/product.entity';
import { fromGeoJson } from '../product/interfaces/geo.interface';
import { GeoPointType } from '../product/types/geo-point.type';
import { ProductType } from '../product/types/product.type';
import { Review } from '../review/entities/review.entity';
import { ReviewType } from '../review/types/review.type';
import { User } from '../user/entities/user.entity';
import { ValidRoles } from '../user/enums/valid-roles.enum';
import { PublicUserType } from '../user/types/public-user.type';
import { AdminTransactionsArgs } from './args/admin-transactions.args';
import { ConfirmMeetingPointArgs } from './args/confirm-meeting-point.args';
import { TransactionsArgs } from './args/transactions.args';
import { UpdateTransactionStatusArgs } from './args/update-transaction-status.args';
import { Transaction } from './entities/transaction.entity';
import { CreateTransactionInput } from './inputs/create-transaction.input';
import { TransactionService } from './transaction.service';
import { PaginatedTransactionsType } from './types/paginated-transactions.type';
import { TransactionType } from './types/transaction.type';

/**
 * Transacciones (módulo 2). Todas las operaciones piden un usuario
 * autenticado; una transacción solo la ven sus participantes y el ADMIN.
 */
@Resolver(() => TransactionType)
export class TransactionResolver {
  constructor(private readonly transactionService: TransactionService) {}

  @Query(() => PaginatedTransactionsType, {
    description:
      'Transacciones en las que participo, de la más reciente a la más antigua. Filtra por estado y por papel (BUYER o SELLER).',
  })
  @Auth()
  myTransactions(
    @CurrentUser() user: User,
    @Args() args: TransactionsArgs,
  ): Promise<IPaginated<Transaction>> {
    return this.transactionService.findMine(user, args);
  }

  @Query(() => TransactionType, {
    description:
      'Detalle de una transacción. Solo sus participantes o un ADMIN (FORBIDDEN para los demás); NOT_FOUND si no existe.',
  })
  @Auth()
  transaction(
    @CurrentUser() user: User,
    @Args() { id }: IdArgs,
  ): Promise<Transaction> {
    return this.transactionService.findOneForUser(id, user);
  }

  @Query(() => PaginatedTransactionsType, {
    description:
      'Todas las transacciones, con filtros por estado, producto y participante. Solo ADMIN (superadmin).',
  })
  @Auth(ValidRoles.ADMIN)
  adminTransactions(
    @Args() args: AdminTransactionsArgs,
  ): Promise<IPaginated<Transaction>> {
    return this.transactionService.findAllAdmin(args);
  }

  @Mutation(() => TransactionType, {
    description:
      'Inicia la compra de un producto y lo reserva; la transacción queda PENDING. NOT_FOUND si el producto no existe o fue retirado; FORBIDDEN si es propio; CONFLICT si ya está reservado o vendido.',
  })
  @Auth()
  createTransaction(
    @CurrentUser() user: User,
    @Args('input') input: CreateTransactionInput,
  ): Promise<Transaction> {
    return this.transactionService.create(user, input);
  }

  @Mutation(() => TransactionType, {
    description:
      'Cambia el estado: PENDING → CANCELLED, AGREED_POINT → COMPLETED o CANCELLED. Completar marca el producto como vendido; cancelar lo devuelve al catálogo. BAD_USER_INPUT si la transición no es válida; FORBIDDEN si no participa ni es ADMIN.',
  })
  @Auth()
  updateTransactionStatus(
    @CurrentUser() user: User,
    @Args() { id, input }: UpdateTransactionStatusArgs,
  ): Promise<Transaction> {
    return this.transactionService.updateStatus(id, user, input.status);
  }

  @Mutation(() => TransactionType, {
    description:
      'Un participante confirma el punto y la fecha (futura) de encuentro; la transacción pasa a AGREED_POINT. BAD_USER_INPUT si ya está completada o cancelada, o si la fecha no es futura; FORBIDDEN si no participa.',
  })
  @Auth()
  confirmMeetingPoint(
    @CurrentUser() user: User,
    @Args() { id, input }: ConfirmMeetingPointArgs,
  ): Promise<Transaction> {
    return this.transactionService.confirmMeetingPoint(id, user, input);
  }

  /** La base guarda GeoJSON ([lng, lat]); la API entrega { lat, lng }. */
  @ResolveField(() => GeoPointType, { nullable: true })
  meetingPoint(@Parent() transaction: Transaction): GeoPointType | null {
    return transaction.meetingPoint
      ? fromGeoJson(transaction.meetingPoint)
      : null;
  }

  /** Producto de la transacción (aunque ya esté vendido). Va por DataLoader. */
  @ResolveField(() => ProductType, {
    description: 'Producto que se intercambia.',
  })
  async product(
    @Parent() transaction: Transaction,
    @Loaders() loaders: LoadersType,
  ): Promise<Product> {
    const product = await loaders.productById.load(transaction.productId);
    if (!product) {
      throw new NotFoundException(
        `Product with id ${transaction.productId} not found`,
      );
    }
    return product;
  }

  @ResolveField(() => PublicUserType, {
    description: 'Comprador (datos públicos).',
  })
  buyer(
    @Parent() transaction: Transaction,
    @Loaders() loaders: LoadersType,
  ): Promise<User> {
    return this.loadUser(loaders, transaction.buyerId);
  }

  @ResolveField(() => PublicUserType, {
    description: 'Vendedor (datos públicos).',
  })
  seller(
    @Parent() transaction: Transaction,
    @Loaders() loaders: LoadersType,
  ): Promise<User> {
    return this.loadUser(loaders, transaction.sellerId);
  }

  /**
   * Reseñas de la transacción (una por participante, como máximo). Quien ve
   * la transacción ya pasó el control de acceso de la query raíz.
   */
  @ResolveField(() => [ReviewType], {
    description: 'Reseñas que dejaron los participantes.',
  })
  reviews(
    @Parent() transaction: Transaction,
    @Loaders() loaders: LoadersType,
  ): Promise<Review[]> {
    return loaders.reviewsByTransactionId.load(transaction.id);
  }

  /** Comprador y vendedor comparten loader: una consulta para toda la lista. */
  private async loadUser(loaders: LoadersType, id: string): Promise<User> {
    const user = await loaders.userById.load(id);
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return user;
  }
}
