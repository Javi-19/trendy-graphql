import {
  Args,
  Int,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { NotFoundException } from '@nestjs/common';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Loaders } from '../common/loaders/loaders.decorator';
import type { Loaders as LoadersType } from '../common/loaders/loaders.service';
import { IdArgs } from '../common/args/id.args';
import { PaginationArgs } from '../common/args/pagination.args';
import { IPaginated } from '../common/types/paginated.type';
import { User } from '../user/entities/user.entity';
import { ProductsArgs } from './args/products.args';
import { ToggleFavoriteArgs } from './args/toggle-favorite.args';
import { UpdateProductArgs } from './args/update-product.args';
import { Product } from './entities/product.entity';
import { CreateProductInput } from './inputs/create-product.input';
import { fromGeoJson } from './interfaces/geo.interface';
import { CatalogProduct, ProductService } from './product.service';
import { GeoPointType } from './types/geo-point.type';
import { PaginatedProductsType } from './types/paginated-products.type';
import { ProductType } from './types/product.type';
import { PublicUserType } from '../user/types/public-user.type';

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

  @Mutation(() => ProductType, {
    description:
      'Publica un producto; el vendedor es el usuario autenticado y queda AVAILABLE.',
  })
  @Auth()
  createProduct(
    @CurrentUser() user: User,
    @Args('input') input: CreateProductInput,
  ): Promise<Product> {
    return this.productService.create(user.id, input);
  }

  @Mutation(() => ProductType, {
    description:
      'Edita un producto AVAILABLE. Solo su dueño, un ADMIN o un MODERATOR (FORBIDDEN para los demás). CONFLICT si está reservado o vendido; NOT_FOUND si no existe o fue retirado.',
  })
  @Auth()
  updateProduct(
    @CurrentUser() user: User,
    @Args() { id, input }: UpdateProductArgs,
  ): Promise<Product> {
    return this.productService.update(id, user, input);
  }

  @Mutation(() => Boolean, {
    description:
      'Retira un producto (borrado lógico). Solo su dueño, un ADMIN o un MODERATOR. CONFLICT si está reservado con una transacción activa; NOT_FOUND si no existe o ya fue retirado.',
  })
  @Auth()
  async deleteProduct(
    @CurrentUser() user: User,
    @Args() { id }: IdArgs,
  ): Promise<boolean> {
    await this.productService.remove(id, user);
    return true;
  }

  @Mutation(() => ProductType, {
    description:
      'Marca o desmarca un producto como favorito del usuario autenticado y lo devuelve con isFavorite actualizado. NOT_FOUND si no existe o fue retirado.',
  })
  @Auth()
  async toggleFavorite(
    @CurrentUser() user: User,
    @Args() { productId }: ToggleFavoriteArgs,
  ): Promise<Product> {
    return this.productService.toggleFavorite(productId, user.id);
  }

  @Query(() => PaginatedProductsType, {
    description:
      'Mis productos favoritos, del más reciente al más antiguo; no incluye los retirados.',
  })
  @Auth()
  myFavorites(
    @CurrentUser() user: User,
    @Args() args: PaginationArgs,
  ): Promise<IPaginated<Product>> {
    return this.productService.findFavorites(user.id, args);
  }

  /**
   * Calculado para el usuario de la petición; no entra en la caché del feed.
   * Sin @Auth(): el guard ya corrió en la operación raíz y repetirlo haría una
   * consulta de usuario por cada producto de la lista. Va por DataLoader: una
   * lista de productos hace una sola consulta de favoritos.
   */
  @ResolveField(() => Boolean)
  isFavorite(
    @Parent() product: Product,
    @CurrentUser() user: User,
    @Loaders() loaders: LoadersType,
  ): Promise<boolean> {
    return loaders.isFavoriteByKey.load({
      productId: product.id,
      userId: user.id,
    });
  }

  /** Vendedor del producto. DataLoader evita una consulta por producto (N+1). */
  @ResolveField(() => PublicUserType, {
    description: 'Vendedor del producto (datos públicos).',
  })
  async seller(
    @Parent() product: Product,
    @Loaders() loaders: LoadersType,
  ): Promise<User> {
    const seller = await loaders.userById.load(product.sellerId);
    if (!seller) {
      throw new NotFoundException(`User with id ${product.sellerId} not found`);
    }
    return seller;
  }

  /** Cuántas personas guardaron el producto; una sola consulta por lista. */
  @ResolveField(() => Int, {
    description: 'Cantidad de usuarios que marcaron el producto como favorito.',
  })
  favoritesCount(
    @Parent() product: Product,
    @Loaders() loaders: LoadersType,
  ): Promise<number> {
    return loaders.favoritesCountByProductId.load(product.id);
  }

  /** La base guarda GeoJSON ([lng, lat]); la API entrega { lat, lng }. */
  @ResolveField(() => GeoPointType)
  location(@Parent() product: Product): GeoPointType {
    return fromGeoJson(product.location);
  }
}
