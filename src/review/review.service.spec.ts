import {
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { Transaction } from '../transaction/entities/transaction.entity';
import { TransactionStatus } from '../transaction/enums/transaction-status.enum';
import { User } from '../user/entities/user.entity';
import { ValidRoles } from '../user/enums/valid-roles.enum';
import { ReviewsArgs } from './args/reviews.args';
import { Review } from './entities/review.entity';
import { recalculateUserRating } from './review-rating';
import { ReviewService } from './review.service';

jest.mock('./review-rating', () => ({
  recalculateUserRating: jest.fn().mockResolvedValue(undefined),
}));

const buyer = { id: 'buyer', role: [ValidRoles.USER] } as User;
const seller = { id: 'seller', role: [ValidRoles.USER] } as User;
const stranger = { id: 'x', role: [ValidRoles.USER] } as User;
const admin = { id: 'admin', role: [ValidRoles.ADMIN] } as User;

const completed = {
  id: 't1',
  buyerId: buyer.id,
  sellerId: seller.id,
  status: TransactionStatus.COMPLETED,
} as Transaction;

const makeReview = (): Review =>
  ({
    id: 'r1',
    transactionId: 't1',
    reviewerId: buyer.id,
    targetUserId: seller.id,
    rating: 4,
    comment: 'Bien',
  }) as Review;

const makeQb = () => {
  const qb: Record<string, jest.Mock> = {};
  for (const m of ['andWhere', 'orderBy', 'addOrderBy', 'skip', 'take']) {
    qb[m] = jest.fn().mockReturnValue(qb);
  }
  qb.getManyAndCount = jest.fn().mockResolvedValue([[makeReview()], 1]);
  return qb;
};

describe('ReviewService', () => {
  const manager = {
    create: jest.fn((_entity: unknown, data: object) => data),
    save: jest.fn((entity: object) => Promise.resolve({ id: 'r1', ...entity })),
    delete: jest.fn(),
  };
  const reviewRepository = {
    findOneBy: jest.fn(),
    exists: jest.fn(),
    createQueryBuilder: jest.fn(),
    manager: {
      transaction: jest.fn((work: (m: typeof manager) => unknown) =>
        work(manager),
      ),
    },
  };
  const transactionRepository = { findOneBy: jest.fn() };
  const service = new ReviewService(
    reviewRepository as unknown as Repository<Review>,
    transactionRepository as unknown as Repository<Transaction>,
  );

  beforeEach(() => jest.clearAllMocks());

  describe('create', () => {
    beforeEach(() => {
      transactionRepository.findOneBy.mockResolvedValue(completed);
      reviewRepository.exists.mockResolvedValue(false);
    });

    it('el comprador reseña al vendedor y se recalcula su promedio', async () => {
      const review = await service.create(buyer, {
        transactionId: 't1',
        rating: 5,
        comment: 'Excelente',
      });

      expect(review).toMatchObject({
        reviewerId: buyer.id,
        targetUserId: seller.id,
        rating: 5,
      });
      expect(recalculateUserRating).toHaveBeenCalledWith(manager, seller.id);
    });

    it('el vendedor reseña al comprador', async () => {
      const review = await service.create(seller, {
        transactionId: 't1',
        rating: 3,
      });
      expect(review).toMatchObject({ targetUserId: buyer.id, comment: null });
    });

    it('no se puede reseñar dos veces la misma transacción (CONFLICT)', async () => {
      reviewRepository.exists.mockResolvedValue(true);
      await expect(
        service.create(buyer, { transactionId: 't1', rating: 5 }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('dos reseñas simultáneas: la violación de UNIQUE es CONFLICT', async () => {
      reviewRepository.manager.transaction.mockRejectedValueOnce({
        code: '23505',
      });
      await expect(
        service.create(buyer, { transactionId: 't1', rating: 5 }),
      ).rejects.toThrow('Ya reseñaste esta transacción');
    });

    it('una transacción no completada responde CONFLICT', async () => {
      transactionRepository.findOneBy.mockResolvedValue({
        ...completed,
        status: TransactionStatus.AGREED_POINT,
      });
      await expect(
        service.create(buyer, { transactionId: 't1', rating: 5 }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('quien no participó recibe FORBIDDEN, aunque sea ADMIN', async () => {
      await expect(
        service.create(stranger, { transactionId: 't1', rating: 5 }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        service.create(admin, { transactionId: 't1', rating: 5 }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('una transacción inexistente responde NOT_FOUND', async () => {
      transactionRepository.findOneBy.mockResolvedValue(null);
      await expect(
        service.create(buyer, { transactionId: 't9', rating: 5 }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('un error inesperado es INTERNAL_SERVER_ERROR', async () => {
      reviewRepository.manager.transaction.mockRejectedValueOnce(
        new Error('db'),
      );
      await expect(
        service.create(buyer, { transactionId: 't1', rating: 5 }),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
    });
  });

  describe('update y remove', () => {
    it('el autor edita la calificación y se recalcula el promedio', async () => {
      reviewRepository.findOneBy.mockResolvedValue(makeReview());
      const saved = await service.update('r1', buyer, { rating: 2 });
      expect(saved).toMatchObject({ rating: 2, comment: 'Bien' });
      expect(recalculateUserRating).toHaveBeenCalledWith(manager, seller.id);
    });

    it('el ADMIN puede editar y borrar el comentario', async () => {
      reviewRepository.findOneBy.mockResolvedValue(makeReview());
      const saved = await service.update('r1', admin, { comment: undefined });
      expect(saved.comment).toBe('Bien');
    });

    it('otro usuario no puede editar ni eliminar (FORBIDDEN)', async () => {
      reviewRepository.findOneBy.mockResolvedValue(makeReview());
      await expect(
        service.update('r1', seller, { rating: 1 }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(service.remove('r1', seller)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('eliminar borra la reseña y recalcula el promedio del reseñado', async () => {
      reviewRepository.findOneBy.mockResolvedValue(makeReview());
      await expect(service.remove('r1', admin)).resolves.toBe(true);
      expect(manager.delete).toHaveBeenCalledWith(Review, { id: 'r1' });
      expect(recalculateUserRating).toHaveBeenCalledWith(manager, seller.id);
    });

    it('una reseña inexistente responde NOT_FOUND', async () => {
      reviewRepository.findOneBy.mockResolvedValue(null);
      await expect(service.findOne('r9')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('consultas', () => {
    it('findAll aplica los tres filtros y pagina', async () => {
      const qb = makeQb();
      reviewRepository.createQueryBuilder.mockReturnValue(qb);
      const args = Object.assign(new ReviewsArgs(), {
        targetUserId: 'a',
        reviewerId: 'b',
        transactionId: 'c',
        page: 3,
        limit: 10,
      });

      const page = await service.findAll(args);

      expect(qb.andWhere).toHaveBeenCalledTimes(3);
      expect(qb.skip).toHaveBeenCalledWith(20);
      expect(page).toMatchObject({ total: 1, page: 3, limit: 10 });
    });

    it('findReceived filtra por el usuario reseñado', async () => {
      const qb = makeQb();
      reviewRepository.createQueryBuilder.mockReturnValue(qb);
      await service.findReceived('u1', { page: 1, limit: 5, skip: 0 });
      expect(qb.andWhere).toHaveBeenCalledWith(
        'review.targetUserId = :targetUserId',
        { targetUserId: 'u1' },
      );
      expect(qb.take).toHaveBeenCalledWith(5);
    });
  });
});
