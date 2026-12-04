import { Field, InputType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsDate, ValidateNested } from 'class-validator';
import { IsFutureDate } from '../../common/validators/is-future-date';
import { GeoPointInput } from '../../product/inputs/geo-point.input';

/** Punto y fecha de encuentro que confirma uno de los participantes. */
@InputType({ description: 'Punto y fecha de encuentro de la transacción.' })
export class ConfirmPointInput {
  @Field(() => GeoPointInput, {
    description: 'Punto de encuentro (latitud y longitud).',
  })
  @ValidateNested()
  @Type(() => GeoPointInput)
  point: GeoPointInput;

  @Field(() => Date, {
    description: 'Fecha y hora del encuentro (ISO 8601); debe ser futura.',
  })
  @Type(() => Date)
  @IsDate()
  @IsFutureDate()
  meetingAt: Date;
}
