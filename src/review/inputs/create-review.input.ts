import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { trim } from '../../common/transforms/string.transforms';

export const MIN_RATING = 1;
export const MAX_RATING = 5;
export const MAX_COMMENT_LENGTH = 500;

/** Reseña sobre la otra persona de una transacción completada. */
@InputType({ description: 'Datos para reseñar una transacción completada.' })
export class CreateReviewInput {
  @Field(() => ID, { description: 'Transacción completada (UUID).' })
  @IsUUID()
  transactionId: string;

  @Field(() => Int, { description: 'Calificación entera de 1 a 5.' })
  @IsInt()
  @Min(MIN_RATING)
  @Max(MAX_RATING)
  rating: number;

  @Field(() => String, {
    nullable: true,
    description: 'Comentario opcional (máximo 500 caracteres).',
  })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(MAX_COMMENT_LENGTH)
  comment?: string;
}
