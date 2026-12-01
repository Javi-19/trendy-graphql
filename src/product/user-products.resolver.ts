import { Args, Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { PaginationArgs } from '../common/args/pagination.args';
import { IPaginated } from '../common/types/paginated.type';
import { User } from '../user/entities/user.entity';
import { PublicUserType } from '../user/types/public-user.type';
import { UserType } from '../user/types/user.type';
import { Product } from './entities/product.entity';
import { ProductService } from './product.service';
import { PaginatedProductsType } from './types/paginated-products.type';

const DESCRIPTION =
  'Productos disponibles del usuario, del más reciente al más antiguo, paginados.';

/**
 * Relación User -> productos. Vive en ProductModule y no en UserModule porque
 * ProductModule ya depende de UserModule; al revés habría una dependencia
 * circular.
 */
@Resolver(() => UserType)
export class UserProductsResolver {
  constructor(private readonly productService: ProductService) {}

  @ResolveField(() => PaginatedProductsType, { description: DESCRIPTION })
  products(
    @Parent() user: User,
    @Args() pagination: PaginationArgs,
  ): Promise<IPaginated<Product>> {
    return this.productService.findAvailableBySeller(user.id, pagination);
  }
}

/** Misma relación para el perfil público (`user`, `users` y `Product.seller`). */
@Resolver(() => PublicUserType)
export class PublicUserProductsResolver {
  constructor(private readonly productService: ProductService) {}

  @ResolveField(() => PaginatedProductsType, { description: DESCRIPTION })
  products(
    @Parent() user: User,
    @Args() pagination: PaginationArgs,
  ): Promise<IPaginated<Product>> {
    return this.productService.findAvailableBySeller(user.id, pagination);
  }
}
