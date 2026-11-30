import { ArgsType, Field } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import { IdArgs } from '../../common/args/id.args';
import { AdminUpdateUserInput } from '../inputs/admin-update-user.input';

/**
 * Argumentos de updateUser. `id` e `input` van en una sola clase porque el
 * ValidationPipe valida cada `@Args()` sin nombre con todos los argumentos de
 * la operación: si `id` fuera aparte, `input` se rechazaría como sobrante.
 */
@ArgsType()
export class UpdateUserArgs extends IdArgs {
  @Field(() => AdminUpdateUserInput, { description: 'Cambios a aplicar.' })
  @ValidateNested()
  @Type(() => AdminUpdateUserInput)
  input: AdminUpdateUserInput;
}
