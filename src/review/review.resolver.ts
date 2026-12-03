import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { IdArgs } from '../common/args/id.args';
import { IPaginated } from '../common/types/paginated.type';
import { User } from '../user/entities/user.entity';
import { ReviewsArgs } from './args/reviews.args';
import { UpdateReviewArgs } from './args/update-review.args';
import { Review } from './entities/review.entity';
import { CreateReviewInput } from './inputs/create-review.input';
import { ReviewService } from './review.service';
import { PaginatedReviewsType } from './types/paginated-reviews.type';
import { ReviewType } from './types/review.type';

/** Reseñas. Todas las operaciones piden un usuario autenticado. */
@Resolver(() => ReviewType)
export class ReviewResolver {
  constructor(private readonly reviewService: ReviewService) {}

  @Query(() => PaginatedReviewsType, {
    description:
      'Reseñas, de la más reciente a la más antigua. Filtra por usuario reseñado, autor o transacción.',
  })
  @Auth()
  reviews(@Args() args: ReviewsArgs): Promise<IPaginated<Review>> {
    return this.reviewService.findAll(args);
  }

  @Query(() => ReviewType, {
    description: 'Una reseña por id. NOT_FOUND si no existe.',
  })
  @Auth()
  review(@Args() { id }: IdArgs): Promise<Review> {
    return this.reviewService.findOne(id);
  }

  @Mutation(() => ReviewType, {
    description:
      'Reseña a la otra persona de una transacción completada y recalcula su promedio. FORBIDDEN si no participó; CONFLICT si la transacción no está completada o ya la reseñó; NOT_FOUND si no existe.',
  })
  @Auth()
  createReview(
    @CurrentUser() user: User,
    @Args('input') input: CreateReviewInput,
  ): Promise<Review> {
    return this.reviewService.create(user, input);
  }

  @Mutation(() => ReviewType, {
    description:
      'Edita la calificación o el comentario y recalcula el promedio. Solo su autor o un ADMIN (FORBIDDEN para los demás).',
  })
  @Auth()
  updateReview(
    @CurrentUser() user: User,
    @Args() { id, input }: UpdateReviewArgs,
  ): Promise<Review> {
    return this.reviewService.update(id, user, input);
  }

  @Mutation(() => Boolean, {
    description:
      'Elimina una reseña y recalcula el promedio. Solo su autor o un ADMIN (FORBIDDEN para los demás).',
  })
  @Auth()
  deleteReview(
    @CurrentUser() user: User,
    @Args() { id }: IdArgs,
  ): Promise<boolean> {
    return this.reviewService.remove(id, user);
  }
}
