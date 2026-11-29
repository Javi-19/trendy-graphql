import { ArgsType, Field, Int } from '@nestjs/graphql';
import { IsInt, Max, Min } from 'class-validator';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/** Argumentos de paginación comunes a todas las listas. */
@ArgsType()
export class PaginationArgs {
  @Field(() => Int, { defaultValue: 1, description: 'Página, desde 1.' })
  @IsInt()
  @Min(1)
  page: number = 1;

  @Field(() => Int, {
    defaultValue: DEFAULT_PAGE_SIZE,
    description: 'Elementos por página (de 1 a 100).',
  })
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit: number = DEFAULT_PAGE_SIZE;

  /** Filas que hay que omitir en la base de datos. */
  get skip(): number {
    return (this.page - 1) * this.limit;
  }
}
