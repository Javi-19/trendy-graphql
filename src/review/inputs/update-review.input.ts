import { InputType, OmitType, PartialType } from '@nestjs/graphql';
import { CreateReviewInput } from './create-review.input';

/**
 * Cambios a una reseña: la calificación y el comentario son opcionales y
 * conservan las validaciones de CreateReviewInput. La transacción no se puede
 * cambiar, por eso se omite.
 */
@InputType({ description: 'Cambios a una reseña.' })
export class UpdateReviewInput extends PartialType(
  OmitType(CreateReviewInput, ['transactionId'] as const),
) {}
