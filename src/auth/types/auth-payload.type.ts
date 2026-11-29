import { Field, ObjectType } from '@nestjs/graphql';
import { UserType } from '../../user/types/user.type';

/** Resultado de registrarse o iniciar sesión. */
@ObjectType({ description: 'Token de acceso y usuario autenticado.' })
export class AuthPayload {
  @Field({ description: 'JWT para el header Authorization: Bearer <token>.' })
  token: string;

  @Field(() => UserType, { description: 'Usuario autenticado.' })
  user: UserType;
}
