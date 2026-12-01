import { Field, Float, ID, Int, ObjectType } from '@nestjs/graphql';
import { ProductCondition } from '../enums/product-condition.enum';
import { ProductStatus } from '../enums/product-status.enum';
import { GeoPointType } from './geo-point.type';

/**
 * Producto publicado. `location` se guarda como GeoJSON y el resolver lo
 * entrega como { lat, lng }; `isFavorite` se calcula para el usuario de la petición; `seller` y
 * `favoritesCount` se resuelven aparte.
 */
@ObjectType('Product', { description: 'Producto publicado en el marketplace.' })
export class ProductType {
  @Field(() => ID, { description: 'Identificador único.' })
  id: string;

  @Field(() => ID, { description: 'Identificador del vendedor.' })
  sellerId: string;

  @Field({ description: 'Título del producto.' })
  title: string;

  @Field({ description: 'Descripción del producto.' })
  description: string;

  @Field(() => String, { nullable: true, description: 'URL de la foto.' })
  photoUrl: string | null;

  @Field(() => Float, {
    description: 'Precio en pesos; 0 si es donación o trueque.',
  })
  price: number;

  @Field({ description: 'Indica si el vendedor acepta trueque.' })
  acceptsBarter: boolean;

  @Field({ description: 'Categoría del producto.' })
  category: string;

  @Field(() => ProductCondition, { description: 'Estado físico.' })
  condition: ProductCondition;

  @Field(() => ProductStatus, { description: 'Estado de la publicación.' })
  status: ProductStatus;

  @Field(() => GeoPointType, { description: 'Ubicación del producto.' })
  location: GeoPointType;

  @Field({ description: 'Barrio del producto (filtro hiperlocal).' })
  neighborhoodId: string;

  @Field(() => Float, {
    nullable: true,
    description: 'Peso estimado en kilogramos, para el impacto ambiental.',
  })
  estimatedWeightKg: number | null;

  @Field(() => Float, {
    nullable: true,
    description: 'Distancia en kilómetros; solo si se buscó con near.',
  })
  distanceKm?: number;

  @Field({
    description:
      'Indica si el usuario autenticado tiene este producto en favoritos.',
  })
  isFavorite: boolean;

  @Field(() => Int, { description: 'Cantidad de visitas.' })
  viewsCount: number;

  @Field(() => Date, { description: 'Fecha de publicación.' })
  createdAt: Date;

  @Field(() => Date, { description: 'Fecha de la última modificación.' })
  updatedAt: Date;
}
