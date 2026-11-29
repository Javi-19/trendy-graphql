import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { ApolloDriverConfig } from '@nestjs/apollo';
import { Request } from 'express';
import { formatError } from '../common/errors/format-error';
import { PublicUserType } from '../user/types/public-user.type';
import { UserType } from '../user/types/user.type';

/** Contexto disponible en cada operación GraphQL. */
export interface GraphqlContext {
  req: Request;
}

type ApolloPlugin = NonNullable<ApolloDriverConfig['plugins']>[number];

/**
 * Página de Apollo Sandbox. La conversión de tipo es necesaria porque
 * @apollo/server publica tipos distintos para CommonJS y para ESM.
 */
function sandboxPlugin(): ApolloPlugin {
  return ApolloServerPluginLandingPageLocalDefault({
    embed: true,
  }) as unknown as ApolloPlugin;
}

/** Configuración de Apollo en modo code-first. */
export const graphqlConfig: Omit<ApolloDriverConfig, 'driver'> = {
  autoSchemaFile: 'schema.gql',
  sortSchema: true,
  // Publica estos tipos aunque todavía ninguna operación los devuelva.
  buildSchemaOptions: { orphanedTypes: [UserType, PublicUserType] },
  path: '/graphql',
  context: ({ req }: GraphqlContext): GraphqlContext => ({ req }),
  // Apollo Sandbox e introspección quedan activos para poder revisar la API.
  formatError,
  // Las excepciones HTTP las traduce formatError, no el transformador de Nest.
  autoTransformHttpErrors: false,
  includeStacktraceInErrorResponses: process.env.NODE_ENV !== 'production',
  playground: false,
  introspection: true,
  plugins: [sandboxPlugin()],
};
