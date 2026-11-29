import { CustomDecorator, SetMetadata } from '@nestjs/common';
import { ValidRoles } from '../../user/enums/valid-roles.enum';

export const ROLES_KEY = 'roles';

/** Declara los roles que pueden ejecutar una operación. */
export const Roles = (...roles: ValidRoles[]): CustomDecorator =>
  SetMetadata(ROLES_KEY, roles);
