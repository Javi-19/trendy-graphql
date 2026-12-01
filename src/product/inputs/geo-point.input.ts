import { Field, Float, InputType } from '@nestjs/graphql';
import { IsLatitude, IsLongitude } from 'class-validator';
import { GeoPoint } from '../interfaces/geo.interface';

/** Ubicación enviada por el cliente. */
@InputType({ description: 'Ubicación en grados decimales.' })
export class GeoPointInput implements GeoPoint {
  @Field(() => Float, { description: 'Latitud, entre -90 y 90.' })
  @IsLatitude()
  lat: number;

  @Field(() => Float, { description: 'Longitud, entre -180 y 180.' })
  @IsLongitude()
  lng: number;
}
