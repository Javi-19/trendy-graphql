import { Field, InputType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { normalizeEmail, trim } from '../../common/transforms/string.transforms';

/**
 * Datos de registro. El rol, el estado y la verificación los fija el servidor,
 * por eso no se pueden enviar.
 */
@InputType({ description: 'Datos para crear una cuenta.' })
export class RegisterInput {
  @Field({ description: 'Correo único, de máximo 254 caracteres.' })
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(254)
  email: string;

  @Field({ description: 'Contraseña de 8 a 12 caracteres.' })
  @IsString()
  @MinLength(8)
  @MaxLength(12)
  password: string;

  @Field({ description: 'Nombre completo, de 2 a 100 caracteres.' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  fullName: string;
}
