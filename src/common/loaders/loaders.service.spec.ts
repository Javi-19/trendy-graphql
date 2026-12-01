import { ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { DataSource } from 'typeorm';
import { loadersFactory } from './loaders.decorator';
import { LoadersService } from './loaders.service';

const makeQb = (rows: object[]) => {
  const qb: Record<string, jest.Mock> = {};
  for (const m of ['select', 'addSelect', 'from', 'where', 'andWhere', 'groupBy']) {
    qb[m] = jest.fn().mockReturnValue(qb);
  }
  qb.getRawMany = jest.fn().mockResolvedValue(rows);
  return qb;
};

describe('LoadersService', () => {
  const repo = { findBy: jest.fn() };
  const dataSource = {
    getRepository: jest.fn(() => repo),
    createQueryBuilder: jest.fn(),
  };
  const service = new LoadersService(dataSource as unknown as DataSource);

  beforeEach(() => jest.clearAllMocks());

  it('userById junta las claves en una sola consulta y respeta el orden', async () => {
    // Arrange
    repo.findBy.mockResolvedValue([{ id: 'b' }, { id: 'a' }]);
    const { userById } = service.create();

    // Act
    const result = await Promise.all([
      userById.load('a'),
      userById.load('b'),
      userById.load('c'),
      userById.load('a'),
    ]);

    // Assert
    expect(repo.findBy).toHaveBeenCalledTimes(1);
    expect(result).toEqual([{ id: 'a' }, { id: 'b' }, null, { id: 'a' }]);
  });

  it('favoritesCountByProductId devuelve 0 para los productos sin favoritos', async () => {
    dataSource.createQueryBuilder.mockReturnValue(
      makeQb([{ productId: 'p1', total: '3' }]),
    );
    const { favoritesCountByProductId } = service.create();

    const result = await Promise.all([
      favoritesCountByProductId.load('p1'),
      favoritesCountByProductId.load('p2'),
    ]);

    expect(result).toEqual([3, 0]);
    expect(dataSource.createQueryBuilder).toHaveBeenCalledTimes(1);
  });

  it('isFavoriteByKey resuelve varios pares con una consulta', async () => {
    dataSource.createQueryBuilder.mockReturnValue(
      makeQb([{ productId: 'p1', userId: 'u1' }]),
    );
    const { isFavoriteByKey } = service.create();

    const result = await Promise.all([
      isFavoriteByKey.load({ productId: 'p1', userId: 'u1' }),
      isFavoriteByKey.load({ productId: 'p2', userId: 'u1' }),
      isFavoriteByKey.load({ productId: 'p1', userId: 'u1' }),
    ]);

    expect(result).toEqual([true, false, true]);
    expect(dataSource.createQueryBuilder).toHaveBeenCalledTimes(1);
  });

  it('cada petición recibe loaders nuevos (no comparten caché)', () => {
    expect(service.create().userById).not.toBe(service.create().userById);
  });

  it('el decorador @Loaders lee los loaders del contexto', () => {
    const loaders = service.create();
    jest.spyOn(GqlExecutionContext, 'create').mockReturnValue({
      getContext: () => ({ loaders }),
    } as unknown as GqlExecutionContext);
    expect(loadersFactory(undefined, {} as ExecutionContext)).toBe(loaders);
  });
});
