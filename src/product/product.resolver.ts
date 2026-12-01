import { Args, Query, ResolveField, Parent, Resolver } from '@nestjs/graphql';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { IdArgs } from '../common/args/id.args';
import { PaginationArgs } from '../common/args/pagination.args';
import { IPaginated } from '../common/types/paginated.type';
import { User } from '../user/entities/user.entity';
import { ProductsArgs } from './args/products.args';
import { Product } from './entities/product.entity';
import { fromGeoJson } from './interfaces/geo.interface';
import { CatalogProduct, ProductService } from './product.service';
import { GeoPointType } from './types/geo-point.type';
import { PaginatedProductsType } from './types/paginated-products.type';
import { ProductType } from './types/product.type';

/** Catálogo de productos. Todas las operaciones piden un usuario autenticado. */
@Resolver(() => ProductType)
export class ProductResolver {
  constructor(private readonly productService: ProductService) {}

  @Query(() => PaginatedProductsType, {
    description:
      'Catálogo de productos disponibles, con filtros por texto, barrio, categoría, condición y precio, búsqueda por cercanía (near), orden y paginación.',
  })
  @Auth()
  products(@Args() args: ProductsArgs): Promise<IPaginated<CatalogProduct>> {
    return this.productService.findAll(args);
  }

  @Query(() => ProductType, {
    description:
      'Detalle de un producto publicado; suma una visita. NOT_FOUND si no existe o fue retirado.',
  })
  @Auth()
  product(@Args() { id }: IdArgs): Promise<Product> {
    return this.productService.findOne(id);
  }

  @Query(() => PaginatedProductsType, {
    description:
      'Mis publicaciones en cualquier estado, incluidas las retiradas, de la más reciente a la más antigua.',
  })
  @Auth()
  myProducts(
    @CurrentUser() user: User,
    @Args() args: PaginationArgs,
  ): Promise<IPaginated<Product>> {
    return this.productService.findMine(user.id, args);
  }

  /** La base guarda GeoJSON ([lng, lat]); la API entrega { lat, lng }. */
  @ResolveField(() => GeoPointType)
  location(@Parent() product: Product): GeoPointType {
    return fromGeoJson(product.location);
  }
}
