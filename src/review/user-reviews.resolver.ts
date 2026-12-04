import { Args, Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { PaginationArgs } from '../common/args/pagination.args';
import { IPaginated } from '../common/types/paginated.type';
import { User } from '../user/entities/user.entity';
import { PublicUserType } from '../user/types/public-user.type';
import { UserType } from '../user/types/user.type';
import { Review } from './entities/review.entity';
import { ReviewService } from './review.service';
import { PaginatedReviewsType } from './types/paginated-reviews.type';

const DESCRIPTION =
  'Reseñas que recibió el usuario, de la más reciente a la más antigua, paginadas.';

/**
 * Relación User → reseñas recibidas. Vive en ReviewModule y no en
 * user.resolver.ts porque ReviewModule ya depende de UserModule; al revés
 * habría una dependencia circular (mismo criterio que user-products.resolver.ts).
 */
@Resolver(() => UserType)
export class UserReviewsResolver {
  constructor(private readonly reviewService: ReviewService) {}

  @ResolveField(() => PaginatedReviewsType, { description: DESCRIPTION })
  reviewsReceived(
    @Parent() user: User,
    @Args() pagination: PaginationArgs,
  ): Promise<IPaginated<Review>> {
    return this.reviewService.findReceived(user.id, pagination);
  }
}

/** Misma relación para el perfil público (`user`, `users`, `Product.seller`…). */
@Resolver(() => PublicUserType)
export class PublicUserReviewsResolver {
  constructor(private readonly reviewService: ReviewService) {}

  @ResolveField(() => PaginatedReviewsType, { description: DESCRIPTION })
  reviewsReceived(
    @Parent() user: User,
    @Args() pagination: PaginationArgs,
  ): Promise<IPaginated<Review>> {
    return this.reviewService.findReceived(user.id, pagination);
  }
}
