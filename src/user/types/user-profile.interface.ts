import { Field, Float, ID, InterfaceType } from '@nestjs/graphql';

/**
 * Campos que comparten el perfil completo (`User`) y el público
 * (`PublicUser`). Existe para que un solo fragment (`UserBasic`) sirva en
 * ambos: un fragment `on PublicUser` no se puede expandir sobre `User`, pero
 * uno `on UserProfile` sí.
 *
 * Ninguna operación devuelve esta interfaz; solo se usa como condición de tipo
 * en fragments.
 */
@InterfaceType('UserProfile', {
  description: 'Datos básicos que comparten el perfil completo y el público.',
})
export abstract class UserProfileInterface {
  @Field(() => ID, { description: 'Identificador único.' })
  id: string;

  @Field({ description: 'Nombre completo.' })
  fullName: string;

  @Field(() => String, { nullable: true, description: 'Avatar elegido.' })
  avatar: string | null;

  @Field(() => Float, { description: 'Promedio de calificaciones recibidas.' })
  ratingAverage: number;
}
