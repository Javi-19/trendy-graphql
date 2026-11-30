import { ArgsType, Field } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PaginationArgs } from '../../common/args/pagination.args';
import { trim } from '../../common/transforms/string.transforms';
import { ValidRoles } from '../enums/valid-roles.enum';
import { VerificationStatus } from '../enums/verification-status';

/** Filtros de la consulta administrativa de usuarios (igual que adminQuery.dto). */
@ArgsType()
export class AdminUsersArgs extends PaginationArgs {
  @Field(() => ValidRoles, {
    nullable: true,
    description: 'Solo usuarios que tienen este rol.',
  })
  @IsOptional()
  @IsEnum(ValidRoles)
  role?: ValidRoles;

  @Field(() => Boolean, {
    nullable: true,
    description: 'true: solo cuentas activas; false: solo desactivadas.',
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @Field(() => VerificationStatus, {
    nullable: true,
    description: 'Solo usuarios con este estado de verificación.',
  })
  @IsOptional()
  @IsEnum(VerificationStatus)
  verificationStatus?: VerificationStatus;

  @Field(() => String, {
    nullable: true,
    description:
      'Texto que debe aparecer en el correo o en el nombre (máximo 100 caracteres).',
  })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
