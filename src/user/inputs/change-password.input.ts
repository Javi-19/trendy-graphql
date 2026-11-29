import { Field, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

/** Cambio de contraseña. */
@InputType({ description: 'Cambio de contraseña.' })
export class ChangePasswordInput {
  @Field({ description: 'Contraseña actual.' })
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @Field({ description: 'Nueva contraseña, distinta, de 8 a 12 caracteres.' })
  @IsString()
  @MinLength(8)
  @MaxLength(12)
  newPassword: string;
}
