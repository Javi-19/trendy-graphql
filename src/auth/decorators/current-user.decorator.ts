import {
  createParamDecorator,
  ExecutionContext,
  InternalServerErrorException,
} from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { GraphqlContext } from '../../graphql/graphql.config';
import { User } from '../../user/entities/user.entity';

/** Lee el usuario autenticado del contexto de GraphQL. */
export function currentUserFactory(
  _data: unknown,
  context: ExecutionContext,
): User {
  const { req } =
    GqlExecutionContext.create(context).getContext<GraphqlContext>();
  const user = (req as GraphqlContext['req'] & { user?: User }).user;

  if (!user) {
    throw new InternalServerErrorException(
      'No hay usuario en la petición (¿falta @Auth() en la operación?)',
    );
  }

  return user;
}

/** Inyecta el usuario autenticado en un resolver (requiere `@Auth()`). */
export const CurrentUser = createParamDecorator(currentUserFactory);
