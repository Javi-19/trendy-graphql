import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { ApolloDriverConfig } from '@nestjs/apollo';
import { Request } from 'express';
import { formatError } from '../common/errors/format-error';
import type { Loaders } from '../common/loaders/loaders.service';
import { TransactionType } from '../transaction/types/transaction.type';

/** Contexto disponible en cada operación GraphQL. */
export interface GraphqlContext {
  req: Request;
  /** DataLoader de esta petición (ver LoadersService). */
  loaders: Loaders;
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

/**
 * Crea el contexto de cada petición: la request y sus loaders nuevos. Se arma
 * en AppModule porque necesita LoadersService, que Nest inyecta.
 */
export function createContext(loadersService: {
  create(): Loaders;
}): ({ req }: { req: Request }) => GraphqlContext {
  return ({ req }) => ({ req, loaders: loadersService.create() });
}

/** Configuración de Apollo en modo code-first. */
export const graphqlConfig: Omit<ApolloDriverConfig, 'driver' | 'context'> = {
  autoSchemaFile: 'schema.gql',
  sortSchema: true,
  path: '/graphql',
  // Apollo Sandbox e introspección quedan activos para poder revisar la API.
  formatError,
  // Las excepciones HTTP las traduce formatError, no el transformador de Nest.
  autoTransformHttpErrors: false,
  includeStacktraceInErrorResponses: process.env.NODE_ENV !== 'production',
  playground: false,
  introspection: true,
  plugins: [sandboxPlugin()],
  // Temporal (C1): Transaction aparece en el schema antes de tener queries.
  // Se quita en C2, cuando myTransactions lo devuelve.
  buildSchemaOptions: { orphanedTypes: [TransactionType] },
};
