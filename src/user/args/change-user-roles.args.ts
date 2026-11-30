import { ArgsType, Field } from '@nestjs/graphql';
import { ArrayNotEmpty, ArrayUnique, IsArray, IsEnum } from 'class-validator';
import { IdArgs } from '../../common/args/id.args';
import { ValidRoles } from '../enums/valid-roles.enum';

/** Cuenta y roles nuevos para changeUserRoles. */
@ArgsType()
export class ChangeUserRolesArgs extends IdArgs {
  @Field(() => [ValidRoles], {
    description:
      'Roles que reemplazan a los actuales: al menos uno y sin repetir.',
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsEnum(ValidRoles, { each: true })
  roles: ValidRoles[];
}
