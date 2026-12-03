import {
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { PaginationArgs } from '../common/args/pagination.args';
import { IPaginated } from '../common/types/paginated.type';
import { Transaction } from '../transaction/entities/transaction.entity';
import { TransactionStatus } from '../transaction/enums/transaction-status.enum';
import { User } from '../user/entities/user.entity';
import { ValidRoles } from '../user/enums/valid-roles.enum';
import { ReviewsArgs } from './args/reviews.args';
import { Review } from './entities/review.entity';
import { CreateReviewInput } from './inputs/create-review.input';
import { UpdateReviewInput } from './inputs/update-review.input';
import { recalculateUserRating } from './review-rating';

/** Código de PostgreSQL para una violación de restricción UNIQUE. */
const UNIQUE_VIOLATION = '23505';
const ALREADY_REVIEWED = 'Ya reseñaste esta transacción';

/** Reglas de negocio de las reseñas (módulo 2). */
@Injectable()
export class ReviewService {
  private readonly logger = new Logger(ReviewService.name);

  constructor(
    @InjectRepository(Review)
    private readonly reviewRepository: Repository<Review>,
    @InjectRepository(Transaction)
    private readonly transactionRepository: Repository<Transaction>,
  ) {}

  // ───────────────────────── Consultas ─────────────────────────

  /** Reseñas, de la más reciente a la más antigua, con filtros opcionales. */
  async findAll(args: ReviewsArgs): Promise<IPaginated<Review>> {
    const qb = this.reviewRepository.createQueryBuilder('review');

    if (args.targetUserId) {
      qb.andWhere('review.targetUserId = :targetUserId', {
        targetUserId: args.targetUserId,
      });
    }
    if (args.reviewerId) {
      qb.andWhere('review.reviewerId = :reviewerId', {
        reviewerId: args.reviewerId,
      });
    }
    if (args.transactionId) {
      qb.andWhere('review.transactionId = :transactionId', {
        transactionId: args.transactionId,
      });
    }

    const [items, total] = await qb
      .orderBy('review.createdAt', 'DESC')
      .addOrderBy('review.id', 'ASC')
      .skip(args.skip)
      .take(args.limit)
      .getManyAndCount();
    return { items, total, page: args.page, limit: args.limit };
  }

  /** Reseñas que recibió un usuario. Alimenta `User.reviewsReceived`. */
  findReceived(
    userId: string,
    pagination: PaginationArgs,
  ): Promise<IPaginated<Review>> {
    return this.findAll(
      Object.assign(new ReviewsArgs(), {
        page: pagination.page,
        limit: pagination.limit,
        targetUserId: userId,
      }),
    );
  }

  /** Una reseña por id; NOT_FOUND si no existe. */
  async findOne(id: string): Promise<Review> {
    const review = await this.reviewRepository.findOneBy({ id });
    if (!review) {
      throw new NotFoundException(`Review with id ${id} not found`);
    }
    return review;
  }

  // ───────────────────────── Escritura ─────────────────────────

  /**
   * Un participante reseña a la otra persona de una transacción.
   *
   * - Transacción inexistente → NOT_FOUND.
   * - Quien no participó en ella → FORBIDDEN.
   * - Transacción no completada, o ya reseñada por esta persona → CONFLICT.
   *
   * La reseña y el nuevo promedio del usuario reseñado se guardan en la misma
   * transacción de base de datos.
   */
  async create(user: User, input: CreateReviewInput): Promise<Review> {
    const transaction = await this.transactionRepository.findOneBy({
      id: input.transactionId,
    });

    if (!transaction) {
      throw new NotFoundException(
        `Transaction with id ${input.transactionId} not found`,
      );
    }
    const isBuyer = transaction.buyerId === user.id;
    if (!isBuyer && transaction.sellerId !== user.id) {
      throw new ForbiddenException(
        'Solo los participantes de la transacción pueden reseñarla',
      );
    }
    if (transaction.status !== TransactionStatus.COMPLETED) {
      throw new ConflictException(
        'Solo se pueden reseñar transacciones completadas',
      );
    }
    const alreadyReviewed = await this.reviewRepository.exists({
      where: { transactionId: transaction.id, reviewerId: user.id },
    });
    if (alreadyReviewed) {
      throw new ConflictException(ALREADY_REVIEWED);
    }

    const targetUserId = isBuyer ? transaction.sellerId : transaction.buyerId;

    return this.runInTransaction(async (manager) => {
      const review = await manager.save(
        manager.create(Review, {
          transactionId: transaction.id,
          reviewerId: user.id,
          targetUserId,
          rating: input.rating,
          comment: input.comment ?? null,
        }),
      );
      await recalculateUserRating(manager, targetUserId);
      return review;
    });
  }

  /** Edita la calificación o el comentario. Solo su autor o un ADMIN. */
  async update(
    id: string,
    user: User,
    input: UpdateReviewInput,
  ): Promise<Review> {
    const review = await this.findOne(id);
    this.assertCanModify(review, user);

    if (input.rating !== undefined) review.rating = input.rating;
    if (input.comment !== undefined) review.comment = input.comment ?? null;

    return this.runInTransaction(async (manager) => {
      const saved = await manager.save(review);
      await recalculateUserRating(manager, review.targetUserId);
      return saved;
    });
  }

  /** Elimina una reseña y recalcula el promedio. Solo su autor o un ADMIN. */
  async remove(id: string, user: User): Promise<boolean> {
    const review = await this.findOne(id);
    this.assertCanModify(review, user);

    await this.runInTransaction(async (manager) => {
      await manager.delete(Review, { id });
      await recalculateUserRating(manager, review.targetUserId);
    });
    return true;
  }

  // ───────────────────────── Permisos y errores ─────────────────────────

  /** Solo el autor de la reseña o el ADMIN pueden cambiarla. */
  private assertCanModify(review: Review, user: User): void {
    if (
      review.reviewerId !== user.id &&
      !user.role.includes(ValidRoles.ADMIN)
    ) {
      throw new ForbiddenException(
        'Solo el autor de la reseña o un ADMIN pueden modificarla',
      );
    }
  }

  /**
   * Ejecuta el trabajo en una transacción de base de datos. Una violación de
   * UNIQUE (dos reseñas simultáneas de la misma persona) es CONFLICT.
   */
  private async runInTransaction<T>(
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.reviewRepository.manager.transaction(work);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (
        typeof error === 'object' &&
        error !== null &&
        (error as { code?: string }).code === UNIQUE_VIOLATION
      ) {
        throw new ConflictException(ALREADY_REVIEWED);
      }
      this.logger.error(
        'Error inesperado al guardar una reseña',
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Unexpected error, check server logs',
      );
    }
  }
}
