import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { GraphqlContext } from '../../graphql/graphql.config';
import { User } from '../../user/entities/user.entity';
import { ValidRoles } from '../../user/enums/valid-roles.enum';
import { ROLES_KEY } from '../decorators/roles.decorator';

/** Comprueba que el usuario tenga alguno de los roles de `@Roles()`. */
@Injectable()
export class GqlRolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<ValidRoles[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!roles || roles.length === 0) return true;

    const { req } =
      GqlExecutionContext.create(context).getContext<GraphqlContext>();
    const user = (req as GraphqlContext['req'] & { user?: User }).user;
    if (!user) throw new UnauthorizedException();

    if (user.role?.some((role) => roles.includes(role))) return true;
    throw new ForbiddenException('No tiene permisos para esta operación');
  }
}
