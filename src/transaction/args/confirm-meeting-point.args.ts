import { ArgsType, Field } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import { IdArgs } from '../../common/args/id.args';
import { ConfirmPointInput } from '../inputs/confirm-point.input';

/** Argumentos de confirmMeetingPoint: la transacción y el punto acordado. */
@ArgsType()
export class ConfirmMeetingPointArgs extends IdArgs {
  @Field(() => ConfirmPointInput, { description: 'Punto y fecha acordados.' })
  @ValidateNested()
  @Type(() => ConfirmPointInput)
  input: ConfirmPointInput;
}
