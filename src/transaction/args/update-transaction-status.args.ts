import { ArgsType, Field } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import { IdArgs } from '../../common/args/id.args';
import { UpdateTransactionStatusInput } from '../inputs/update-transaction-status.input';

/**
 * Argumentos de updateTransactionStatus. `id` e `input` van en una sola clase
 * porque el ValidationPipe valida cada `@Args()` sin nombre con todos los
 * argumentos de la operación (ver UpdateProductArgs).
 */
@ArgsType()
export class UpdateTransactionStatusArgs extends IdArgs {
  @Field(() => UpdateTransactionStatusInput, { description: 'Nuevo estado.' })
  @ValidateNested()
  @Type(() => UpdateTransactionStatusInput)
  input: UpdateTransactionStatusInput;
}
