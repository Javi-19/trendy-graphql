import { ArgsType, Field } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationArgs } from '../../common/args/pagination.args';
import { trim } from '../../common/transforms/string.transforms';

/** Filtros de la lista pública de usuarios. */
@ArgsType()
export class UsersArgs extends PaginationArgs {
  @Field(() => String, {
    nullable: true,
    description:
      'Texto que debe aparecer en el nombre (máximo 100 caracteres). No busca por correo.',
  })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
