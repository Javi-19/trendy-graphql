import { Field, Float, ObjectType } from '@nestjs/graphql';
import { GeoPoint } from '../interfaces/geo.interface';

/** Punto geográfico tal como viaja en la API. */
@ObjectType('GeoPoint', { description: 'Ubicación en grados decimales.' })
export class GeoPointType implements GeoPoint {
  @Field(() => Float, { description: 'Latitud, entre -90 y 90.' })
  lat: number;

  @Field(() => Float, { description: 'Longitud, entre -180 y 180.' })
  lng: number;
}
