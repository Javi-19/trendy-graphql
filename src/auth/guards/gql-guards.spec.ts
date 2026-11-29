import {
  ExecutionContext,
  ForbiddenException,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { User } from '../../user/entities/user.entity';
import { ValidRoles } from '../../user/enums/valid-roles.enum';
import { currentUserFactory } from '../decorators/current-user.decorator';
import { GqlAuthGuard } from './gql-auth.guard';
import { GqlRolesGuard } from './gql-roles.guard';

/** Contexto mínimo de una operación GraphQL: [root, args, context, info]. */
function gqlContext(req: object): ExecutionContext {
  const args = [undefined, {}, { req }, {}];
  return {
    getType: () => 'graphql',
    getArgs: () => args,
    getArgByIndex: (index: number) => args[index],
    getHandler: () => gqlContext,
    getClass: () => Object,
  } as unknown as ExecutionContext;
}

const guardFor = (roles?: ValidRoles[]): GqlRolesGuard =>
  new GqlRolesGuard({
    getAllAndOverride: () => roles,
  } as unknown as Reflector);

const userWith = (...role: ValidRoles[]): User => ({ role }) as User;

describe('GqlAuthGuard', () => {
  it('getRequest toma la petición del contexto de GraphQL', () => {
    const req = { headers: {} };

    expect(new GqlAuthGuard().getRequest(gqlContext(req))).toBe(req);
  });
});

describe('GqlRolesGuard', () => {
  it('permite si la operación no pide roles', () => {
    expect(guardFor([]).canActivate(gqlContext({}))).toBe(true);
    expect(guardFor(undefined).canActivate(gqlContext({}))).toBe(true);
  });

  it('permite con el rol correcto', () => {
    const context = gqlContext({ user: userWith(ValidRoles.ADMIN) });

    expect(guardFor([ValidRoles.ADMIN]).canActivate(context)).toBe(true);
  });

  it('lanza Forbidden sin el rol', () => {
    const context = gqlContext({ user: userWith(ValidRoles.USER) });

    expect(() => guardFor([ValidRoles.ADMIN]).canActivate(context)).toThrow(
      ForbiddenException,
    );
  });

  it('lanza Unauthorized si no hay usuario', () => {
    expect(() =>
      guardFor([ValidRoles.ADMIN]).canActivate(gqlContext({})),
    ).toThrow(UnauthorizedException);
  });
});

describe('CurrentUser', () => {
  it('devuelve el usuario de la petición', () => {
    const user = userWith(ValidRoles.USER);

    expect(currentUserFactory(undefined, gqlContext({ user }))).toBe(user);
  });

  it('falla si se usa sin @Auth()', () => {
    expect(() => currentUserFactory(undefined, gqlContext({}))).toThrow(
      InternalServerErrorException,
    );
  });
});
