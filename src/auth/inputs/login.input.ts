import { Field, InputType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { IsEmail, IsString } from 'class-validator';
import { normalizeEmail } from '../../common/transforms/string.transforms';

/** Credenciales de inicio de sesión. */
@InputType({ description: 'Credenciales para iniciar sesión.' })
export class LoginInput {
  @Field({ description: 'Correo registrado.' })
  @Transform(normalizeEmail)
  @IsEmail()
  email: string;

  @Field({ description: 'Contraseña de la cuenta.' })
  @IsString()
  password: string;
}
