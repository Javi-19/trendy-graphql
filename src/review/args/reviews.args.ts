import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsOptional, IsUUID } from 'class-validator';
import { PaginationArgs } from '../../common/args/pagination.args';

/** Filtros de la lista de reseñas. */
@ArgsType()
export class ReviewsArgs extends PaginationArgs {
  @Field(() => ID, {
    nullable: true,
    description: 'Solo las reseñas que recibió este usuario (UUID).',
  })
  @IsOptional()
  @IsUUID()
  targetUserId?: string;

  @Field(() => ID, {
    nullable: true,
    description: 'Solo las reseñas que escribió este usuario (UUID).',
  })
  @IsOptional()
  @IsUUID()
  reviewerId?: string;

  @Field(() => ID, {
    nullable: true,
    description: 'Solo las reseñas de esta transacción (UUID).',
  })
  @IsOptional()
  @IsUUID()
  transactionId?: string;
}
