import { Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Loaders } from '../common/loaders/loaders.decorator';
import type { Loaders as LoadersType } from '../common/loaders/loaders.service';
import { Product } from '../product/entities/product.entity';
import { ProductType } from '../product/types/product.type';
import { User } from '../user/entities/user.entity';
import { ValidRoles } from '../user/enums/valid-roles.enum';
import { Transaction } from './entities/transaction.entity';
import { TransactionType } from './types/transaction.type';

/**
 * Relación módulo 1 → módulo 2: las transacciones de un producto.
 *
 * Vive en TransactionModule y no en product.resolver.ts porque
 * TransactionModule ya depende de ProductModule; al revés habría una
 * dependencia circular (el mismo criterio de user-products.resolver.ts).
 */
@Resolver(() => ProductType)
export class ProductTransactionsResolver {
  /**
   * Solo el dueño del producto y el ADMIN ven sus transacciones; para los
   * demás la lista llega vacía, así no se revela quién compra qué. Va por
   * DataLoader: una lista de productos hace una sola consulta de transacciones.
   */
  @ResolveField(() => [TransactionType], {
    description:
      'Transacciones del producto, de la más reciente a la más antigua. Solo las ve su dueño o un ADMIN; para los demás es una lista vacía.',
  })
  async transactions(
    @Parent() product: Product,
    @CurrentUser() user: User,
    @Loaders() loaders: LoadersType,
  ): Promise<Transaction[]> {
    const canSee =
      product.sellerId === user.id || user.role.includes(ValidRoles.ADMIN);
    if (!canSee) {
      return [];
    }
    return loaders.transactionsByProductId.load(product.id);
  }
}
