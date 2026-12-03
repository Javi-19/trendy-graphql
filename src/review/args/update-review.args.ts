import { ArgsType, Field } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import { IdArgs } from '../../common/args/id.args';
import { UpdateReviewInput } from '../inputs/update-review.input';

/**
 * Argumentos de updateReview. `id` e `input` van en una sola clase porque el
 * ValidationPipe valida cada `@Args()` sin nombre con todos los argumentos de
 * la operación (ver UpdateProductArgs).
 */
@ArgsType()
export class UpdateReviewArgs extends IdArgs {
  @Field(() => UpdateReviewInput, { description: 'Cambios a aplicar.' })
  @ValidateNested()
  @Type(() => UpdateReviewInput)
  input: UpdateReviewInput;
}
