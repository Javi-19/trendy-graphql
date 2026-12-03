import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TransactionModule } from '../transaction/transaction.module';
import { UserModule } from '../user/user.module';
import { Review } from './entities/review.entity';
import { ReviewResolver } from './review.resolver';
import { ReviewService } from './review.service';

/** Reseñas entre los participantes de una transacción (módulo 2). */
@Module({
  imports: [TypeOrmModule.forFeature([Review]), UserModule, TransactionModule],
  providers: [ReviewService, ReviewResolver],
  exports: [TypeOrmModule, ReviewService],
})
export class ReviewModule {}
