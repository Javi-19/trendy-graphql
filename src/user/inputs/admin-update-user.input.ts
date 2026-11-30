import { Field, InputType, OmitType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { IsEmail, MaxLength, ValidateIf } from 'class-validator';
import { normalizeEmail } from '../../common/transforms/string.transforms';
import { UpdateMeInput } from './update-me.input';

/**
 * Edición de una cuenta por el superadmin: los campos del perfil (nombre,
 * presentación y foto) más el correo. Los roles y el estado tienen sus propias
 * mutations; la contraseña y la calificación nunca se editan aquí.
 */
@InputType({ description: 'Cambios del superadmin sobre otra cuenta.' })
export class AdminUpdateUserInput extends OmitType(UpdateMeInput, [
  'avatar',
] as const) {
  @Field(() => String, {
    nullable: true,
    description: 'Nuevo correo, único, de máximo 254 caracteres.',
  })
  @Transform(normalizeEmail)
  // Se puede omitir, pero no enviar como null.
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsEmail()
  @MaxLength(254)
  email?: string;
}
