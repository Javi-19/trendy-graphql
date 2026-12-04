import { ObjectType } from '@nestjs/graphql';
import { Paginated } from '../../common/types/paginated.type';
import { ReviewType } from './review.type';

/** Página de reseñas. */
@ObjectType('PaginatedReviews', { description: 'Página de reseñas.' })
export class PaginatedReviewsType extends Paginated(ReviewType) {}
