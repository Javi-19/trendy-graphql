import { Type } from '@nestjs/common';
import { Field, Int, ObjectType } from '@nestjs/graphql';

/** Página de resultados de una consulta. */
export interface IPaginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Crea el tipo base de una lista paginada. Uso:
 *
 * `@ObjectType('PaginatedProducts')`
 * `class PaginatedProductsType extends Paginated(ProductType) {}`
 */
export function Paginated<T>(itemType: Type<T>): Type<IPaginated<T>> {
  @ObjectType({ isAbstract: true })
  abstract class PaginatedType implements IPaginated<T> {
    @Field(() => [itemType], { description: 'Elementos de la página.' })
    items: T[];

    @Field(() => Int, { description: 'Total de resultados.' })
    total: number;

    @Field(() => Int, { description: 'Página actual, desde 1.' })
    page: number;

    @Field(() => Int, { description: 'Tamaño de página.' })
    limit: number;
  }

  return PaginatedType as Type<IPaginated<T>>;
}
