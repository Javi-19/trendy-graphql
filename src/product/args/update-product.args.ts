import { ArgsType, Field } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import { IdArgs } from '../../common/args/id.args';
import { UpdateProductInput } from '../inputs/update-product.input';

/**
 * Argumentos de updateProduct. `id` e `input` van en una sola clase porque el
 * ValidationPipe valida cada `@Args()` sin nombre con todos los argumentos de
 * la operación: si `id` fuera aparte, `input` se rechazaría como sobrante.
 */
@ArgsType()
export class UpdateProductArgs extends IdArgs {
  @Field(() => UpdateProductInput, { description: 'Cambios a aplicar.' })
  @ValidateNested()
  @Type(() => UpdateProductInput)
  input: UpdateProductInput;
}
