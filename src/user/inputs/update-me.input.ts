import { Field, InputType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { trim } from '../../common/transforms/string.transforms';
import { IsProfilePhoto } from '../../common/validators/is-profile-photo';

/** Objetos y colores de avatar que ofrece la web de Trendy. */
export const AVATAR_PATTERN =
  /^(planta|camara|bici|guitarra|libros|audifonos|lampara|silla|chaqueta|zapatos):#(FCBF49|F77F00|BFD7E6|CFE3C8|F3D9C9)$/;

/** Cambios del propio perfil. Los campos que no se envían no cambian. */
@InputType({ description: 'Cambios del propio perfil.' })
export class UpdateMeInput {
  @Field(() => String, {
    nullable: true,
    description:
      'Nombre de 2 a 100 caracteres. No se puede cambiar con la identidad verificada o en revisión.',
  })
  @Transform(trim)
  // Se puede omitir, pero no enviar como null.
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  fullName?: string;

  @Field(() => String, {
    nullable: true,
    description: 'Presentación de hasta 300 caracteres.',
  })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  info?: string | null;

  @Field(() => String, {
    nullable: true,
    description: 'URL http(s) o data URL JPEG/PNG/WebP. null quita la foto.',
  })
  @IsOptional()
  @IsProfilePhoto()
  photoUrl?: string | null;

  @Field(() => String, {
    nullable: true,
    description: 'Avatar «objeto:#COLOR». null vuelve al automático.',
  })
  @IsOptional()
  @Matches(AVATAR_PATTERN, { message: 'avatar no es un objeto y color válidos' })
  avatar?: string | null;
}
