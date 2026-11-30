import { Field, InputType } from '@nestjs/graphql';
import { ArrayNotEmpty, ArrayUnique, IsArray, IsEnum } from 'class-validator';
import { RegisterInput } from '../../auth/inputs/register.input';
import { ValidRoles } from '../enums/valid-roles.enum';

/**
 * Cuenta creada por el superadmin. Tiene las mismas validaciones que el
 * registro y además los roles, que en el auto-registro fija el servidor.
 */
@InputType({ description: 'Datos para que el superadmin cree una cuenta.' })
export class CreateUserInput extends RegisterInput {
  @Field(() => [ValidRoles], {
    description: 'Roles de la cuenta: al menos uno y sin repetir.',
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsEnum(ValidRoles, { each: true })
  roles: ValidRoles[];
}
