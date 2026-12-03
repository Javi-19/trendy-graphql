import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransactionModule } from '../transaction/transaction.module';
import { UserModule } from '../user/user.module';
import { Review } from './entities/review.entity';
import { ReviewRelationsResolver } from './review-relations.resolver';
import { ReviewResolver } from './review.resolver';
import { ReviewService } from './review.service';
import {
  PublicUserReviewsResolver,
  UserReviewsResolver,
} from './user-reviews.resolver';

/** Reseñas entre los participantes de una transacción (módulo 2). */
@Module({
  imports: [TypeOrmModule.forFeature([Review]), UserModule, TransactionModule],
  providers: [
    ReviewService,
    ReviewResolver,
    ReviewRelationsResolver,
    UserReviewsResolver,
    PublicUserReviewsResolver,
  ],
  exports: [TypeOrmModule, ReviewService],
})
export class ReviewModule {}
