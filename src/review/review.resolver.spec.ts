import { NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { PaginationArgs } from '../common/args/pagination.args';
import type { Loaders } from '../common/loaders/loaders.service';
import { Transaction } from '../transaction/entities/transaction.entity';
import { User } from '../user/entities/user.entity';
import { ValidRoles } from '../user/enums/valid-roles.enum';
import { ReviewsArgs } from './args/reviews.args';
import { Review } from './entities/review.entity';
import { ReviewRelationsResolver } from './review-relations.resolver';
import { ReviewResolver } from './review.resolver';
import { ReviewService } from './review.service';
import {
  PublicUserReviewsResolver,
  UserReviewsResolver,
} from './user-reviews.resolver';

const user = { id: 'u1', role: [ValidRoles.USER] } as User;
const review = {
  id: 'r1',
  transactionId: 't1',
  reviewerId: 'b1',
  targetUserId: 's1',
} as Review;

const service = {
  findAll: jest.fn(),
  findOne: jest.fn(),
  findReceived: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
};

beforeEach(() => jest.clearAllMocks());

describe('ReviewResolver', () => {
  const resolver = new ReviewResolver(service as unknown as ReviewService);

  it('reviews y review delegan en el servicio', () => {
    const args = new ReviewsArgs();
    void resolver.reviews(args);
    void resolver.review({ id: 'r1' });
    expect(service.findAll).toHaveBeenCalledWith(args);
    expect(service.findOne).toHaveBeenCalledWith('r1');
  });

  it('las mutations pasan el usuario autenticado', () => {
    const input = { transactionId: 't1', rating: 5 };
    void resolver.createReview(user, input);
    void resolver.updateReview(user, { id: 'r1', input: { rating: 4 } });
    void resolver.deleteReview(user, { id: 'r1' });
    expect(service.create).toHaveBeenCalledWith(user, input);
    expect(service.update).toHaveBeenCalledWith('r1', user, { rating: 4 });
    expect(service.remove).toHaveBeenCalledWith('r1', user);
  });

  it('todas las operaciones exigen autenticación', () => {
    for (const name of [
      'reviews',
      'review',
      'createReview',
      'updateReview',
      'deleteReview',
    ] as const) {
      expect(
        Reflect.getMetadata(GUARDS_METADATA, ReviewResolver.prototype[name]),
      ).toHaveLength(2);
    }
  });
});

describe('ReviewRelationsResolver', () => {
  const resolver = new ReviewRelationsResolver();
  const transaction = {
    id: 't1',
    buyerId: 'b1',
    sellerId: 's1',
  } as Transaction;
  const makeLoaders = () => ({
    transactionById: { load: jest.fn().mockResolvedValue(transaction) },
    userById: {
      load: jest.fn((id: string) =>
        Promise.resolve(id === 'gone' ? null : { id }),
      ),
    },
  });

  it('un participante ve la transacción de la reseña', async () => {
    const loaders = makeLoaders();
    const buyer = { id: 'b1', role: [ValidRoles.USER] } as User;
    await expect(
      resolver.transaction(review, buyer, loaders as unknown as Loaders),
    ).resolves.toBe(transaction);
  });

  it('el ADMIN también la ve', async () => {
    const loaders = makeLoaders();
    const admin = { id: 'a', role: [ValidRoles.ADMIN] } as User;
    await expect(
      resolver.transaction(review, admin, loaders as unknown as Loaders),
    ).resolves.toBe(transaction);
  });

  it('un tercero recibe null: no ve el punto de encuentro de otros', async () => {
    const loaders = makeLoaders();
    await expect(
      resolver.transaction(review, user, loaders as unknown as Loaders),
    ).resolves.toBeNull();
  });

  it('si la transacción no existe el campo es null', async () => {
    const loaders = makeLoaders();
    loaders.transactionById.load.mockResolvedValue(null);
    await expect(
      resolver.transaction(review, user, loaders as unknown as Loaders),
    ).resolves.toBeNull();
  });

  it('reviewer y reviewed usan el loader de usuarios', async () => {
    const loaders = makeLoaders() as unknown as Loaders;
    await expect(resolver.reviewer(review, loaders)).resolves.toEqual({
      id: 'b1',
    });
    await expect(resolver.reviewed(review, loaders)).resolves.toEqual({
      id: 's1',
    });
    await expect(
      resolver.reviewed({ ...review, targetUserId: 'gone' }, loaders),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('reviewsReceived', () => {
  it('User y PublicUser piden las reseñas recibidas del usuario', () => {
    const pagination = new PaginationArgs();
    new UserReviewsResolver(
      service as unknown as ReviewService,
    ).reviewsReceived(user, pagination);
    new PublicUserReviewsResolver(
      service as unknown as ReviewService,
    ).reviewsReceived(user, pagination);
    expect(service.findReceived).toHaveBeenCalledTimes(2);
    expect(service.findReceived).toHaveBeenCalledWith('u1', pagination);
  });
});
