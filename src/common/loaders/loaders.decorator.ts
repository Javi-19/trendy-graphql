import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { GraphqlContext } from '../../graphql/graphql.config';
import type { Loaders as LoadersType } from './loaders.service';

/** Lee los loaders de la petición actual del contexto de GraphQL. */
export function loadersFactory(
  _data: unknown,
  context: ExecutionContext,
): LoadersType {
  return GqlExecutionContext.create(context).getContext<GraphqlContext>()
    .loaders;
}

/** Inyecta los DataLoader de la petición en un resolver o @ResolveField. */
export const Loaders = createParamDecorator(loadersFactory);
