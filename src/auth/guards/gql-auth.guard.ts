import { ExecutionContext, Injectable } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';
import { GraphqlContext } from '../../graphql/graphql.config';

/** Exige un JWT válido en una operación GraphQL. */
@Injectable()
export class GqlAuthGuard extends AuthGuard('jwt') {
  /** Passport lee la petición HTTP desde el contexto de GraphQL. */
  override getRequest(context: ExecutionContext): Request {
    return GqlExecutionContext.create(context).getContext<GraphqlContext>().req;
  }
}
