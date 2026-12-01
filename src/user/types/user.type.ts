import { Field, Float, ID, Int, ObjectType } from '@nestjs/graphql';
import { ValidRoles } from '../enums/valid-roles.enum';
import { VerificationStatus } from '../enums/verification-status';
import { UserProfileInterface } from './user-profile.interface';

/**
 * Perfil completo de una cuenta. Solo se publica lo declarado aquí: nunca
 * `password` ni `tokenVersion`.
 */
@ObjectType('User', {
  description: 'Perfil completo de una cuenta.',
  implements: () => [UserProfileInterface],
})
export class UserType implements UserProfileInterface {
  @Field(() => ID, { description: 'Identificador único.' })
  id: string;

  @Field({ description: 'Correo electrónico normalizado.' })
  email: string;

  @Field({ description: 'Nombre completo.' })
  fullName: string;

  @Field(() => String, { nullable: true, description: 'Presentación.' })
  info: string | null;

  @Field(() => String, { nullable: true, description: 'Foto de perfil.' })
  photoUrl: string | null;

  @Field(() => String, { nullable: true, description: 'Avatar elegido.' })
  avatar: string | null;

  @Field(() => [ValidRoles], { description: 'Roles asignados.' })
  role: ValidRoles[];

  @Field(() => VerificationStatus, { description: 'Estado de verificación.' })
  verificationStatus: VerificationStatus;

  @Field(() => Date, {
    nullable: true,
    description: 'Cuándo se pidió la verificación.',
  })
  verificationRequestedAt: Date | null;

  @Field(() => String, {
    nullable: true,
    description: 'Motivo del último rechazo de la verificación.',
  })
  verificationRejectionReason: string | null;

  @Field({ description: 'Indica si la cuenta está activa.' })
  isActive: boolean;

  @Field(() => Float, { description: 'Promedio de calificaciones recibidas.' })
  ratingAverage: number;

  @Field(() => Int, { description: 'Cantidad de reseñas recibidas.' })
  reviewsCount: number;

  @Field({ description: 'Fecha de creación.' })
  createdAt: Date;

  @Field({ description: 'Fecha de la última actualización.' })
  updatedAt: Date;
}
