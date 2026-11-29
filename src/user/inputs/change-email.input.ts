import { Field, InputType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { normalizeEmail } from '../../common/transforms/string.transforms';

/** Cambio de correo. */
@InputType({ description: 'Cambio de correo.' })
export class ChangeEmailInput {
  @Field({ description: 'Contraseña actual.' })
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @Field({ description: 'Nuevo correo, que no esté en uso.' })
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(254)
  newEmail: string;
}
