import { Args, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { IdArgs } from '../common/args/id.args';
import { IPaginated } from '../common/types/paginated.type';
import { fromGeoJson } from '../product/interfaces/geo.interface';
import { GeoPointType } from '../product/types/geo-point.type';
import { User } from '../user/entities/user.entity';
import { ValidRoles } from '../user/enums/valid-roles.enum';
import { AdminTransactionsArgs } from './args/admin-transactions.args';
import { TransactionsArgs } from './args/transactions.args';
import { Transaction } from './entities/transaction.entity';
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

  /** La base guarda GeoJSON ([lng, lat]); la API entrega { lat, lng }. */
  @ResolveField(() => GeoPointType, { nullable: true })
  meetingPoint(@Parent() transaction: Transaction): GeoPointType | null {
    return transaction.meetingPoint
      ? fromGeoJson(transaction.meetingPoint)
      : null;
  }
}
