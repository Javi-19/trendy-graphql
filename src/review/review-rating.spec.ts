import { EntityManager } from 'typeorm';
import { User } from '../user/entities/user.entity';
import { recalculateUserRating } from './review-rating';

const makeManager = (row: { average: string | null; total: string }) => {
  const qb: Record<string, jest.Mock> = {};
  for (const m of ['select', 'addSelect', 'where']) {
    qb[m] = jest.fn().mockReturnValue(qb);
  }
  qb.getRawOne = jest.fn().mockResolvedValue(row);
  return {
    createQueryBuilder: jest.fn().mockReturnValue(qb),
    update: jest.fn(),
  };
};

describe('recalculateUserRating', () => {
  it('guarda el promedio con dos decimales y la cantidad de reseñas', async () => {
    const manager = makeManager({ average: '4.33333', total: '3' });
    await recalculateUserRating(manager as unknown as EntityManager, 'u1');
    expect(manager.update).toHaveBeenCalledWith(User, 'u1', {
      ratingAverage: 4.33,
      reviewsCount: 3,
    });
  });

  it('sin reseñas deja el promedio en 0', async () => {
    const manager = makeManager({ average: null, total: '0' });
    await recalculateUserRating(manager as unknown as EntityManager, 'u1');
    expect(manager.update).toHaveBeenCalledWith(User, 'u1', {
      ratingAverage: 0,
      reviewsCount: 0,
    });
  });
});
