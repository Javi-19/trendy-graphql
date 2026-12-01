import { ObjectType } from '@nestjs/graphql';
import { Paginated } from '../../common/types/paginated.type';
import { ProductType } from './product.type';

/** Página de productos. */
@ObjectType('PaginatedProducts', { description: 'Página de productos.' })
export class PaginatedProductsType extends Paginated(ProductType) {}
