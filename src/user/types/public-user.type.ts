import { Field, Float, ID, Int, ObjectType } from '@nestjs/graphql';
import { VerificationStatus } from '../enums/verification-status';
import { UserProfileInterface } from './user-profile.interface';

/**
 * Lo que otra persona autenticada puede ver de un usuario. No incluye correo,
 * roles, estado de la cuenta ni datos de autenticación.
 */
@ObjectType('PublicUser', {
  description: 'Datos públicos de un usuario.',
  implements: () => [UserProfileInterface],
})
export class PublicUserType implements UserProfileInterface {
  @Field(() => ID, { description: 'Identificador único.' })
  id: string;

  @Field({ description: 'Nombre completo.' })
  fullName: string;

  @Field(() => String, { nullable: true, description: 'Presentación.' })
  info: string | null;

  @Field(() => String, { nullable: true, description: 'Foto de perfil.' })
  photoUrl: string | null;

  @Field(() => String, { nullable: true, description: 'Avatar elegido.' })
  avatar: string | null;

  @Field(() => VerificationStatus, { description: 'Estado de verificación.' })
  verificationStatus: VerificationStatus;

  @Field(() => Float, { description: 'Promedio de calificaciones recibidas.' })
  ratingAverage: number;

  @Field(() => Int, { description: 'Cantidad de reseñas recibidas.' })
  reviewsCount: number;

  @Field({ description: 'Miembro desde.' })
  createdAt: Date;
}
