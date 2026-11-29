import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { ApolloDriverConfig } from '@nestjs/apollo';
import { Request } from 'express';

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
  path: '/graphql',
  context: ({ req }: GraphqlContext): GraphqlContext => ({ req }),
  // Apollo Sandbox e introspección quedan activos para poder revisar la API.
  playground: false,
  introspection: true,
  plugins: [sandboxPlugin()],
};
