import { applyDecorators, UseGuards } from '@nestjs/common';
import { ValidRoles } from '../../user/enums/valid-roles.enum';
import { GqlAuthGuard } from '../guards/gql-auth.guard';
import { GqlRolesGuard } from '../guards/gql-roles.guard';
import { Roles } from './roles.decorator';

/**
 * Exige JWT válido y, opcionalmente, alguno de los roles indicados.
 * El orden importa: primero se autentica y después se revisa el rol.
 */
export function Auth(
  ...roles: ValidRoles[]
): ReturnType<typeof applyDecorators> {
  return applyDecorators(
    Roles(...roles),
    UseGuards(GqlAuthGuard, GqlRolesGuard),
  );
}
