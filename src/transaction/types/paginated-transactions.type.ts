import { ObjectType } from '@nestjs/graphql';
import { Paginated } from '../../common/types/paginated.type';
import { TransactionType } from './transaction.type';

/** Página de transacciones. */
@ObjectType('PaginatedTransactions', {
  description: 'Página de transacciones.',
})
export class PaginatedTransactionsType extends Paginated(TransactionType) {}
