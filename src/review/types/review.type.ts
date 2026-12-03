import { Field, ID, Int, ObjectType } from '@nestjs/graphql';

/**
 * Reseña de un participante sobre el otro. `transaction`, `reviewer` y
 * `reviewed` se resuelven aparte con DataLoader.
 */
@ObjectType('Review', {
  description: 'Reseña que deja un participante al completar una transacción.',
})
export class ReviewType {
  @Field(() => ID, { description: 'Identificador único.' })
  id: string;

  @Field(() => ID, { description: 'Transacción reseñada.' })
  transactionId: string;

  @Field(() => ID, { description: 'Autor de la reseña.' })
  reviewerId: string;

  @Field(() => ID, {
    description: 'Usuario reseñado (la otra persona de la transacción).',
  })
  targetUserId: string;

  @Field(() => Int, { description: 'Calificación de 1 a 5.' })
  rating: number;

  @Field(() => String, { nullable: true, description: 'Comentario opcional.' })
  comment: string | null;

  @Field(() => Date, { description: 'Fecha de la reseña.' })
  createdAt: Date;
}
