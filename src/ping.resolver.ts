import { Query, Resolver } from '@nestjs/graphql';

/** Consulta temporal para comprobar que el servidor GraphQL responde. */
@Resolver()
export class PingResolver {
  @Query(() => String, { description: 'Comprobación temporal del servidor.' })
  ping(): string {
    return 'pong';
  }
}
