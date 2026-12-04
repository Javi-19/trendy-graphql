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
  const repo = { findBy: jest.fn(), find: jest.fn() };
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

  it('productById y transactionById devuelven null para los ids que no existen', async () => {
    repo.findBy.mockResolvedValueOnce([{ id: 'p2' }]);
    repo.findBy.mockResolvedValueOnce([{ id: 't1' }]);
    const { productById, transactionById } = service.create();

    const products = await Promise.all([
      productById.load('p1'),
      productById.load('p2'),
    ]);
    const transactions = await Promise.all([
      transactionById.load('t1'),
      transactionById.load('t2'),
    ]);

    expect(products).toEqual([null, { id: 'p2' }]);
    expect(transactions).toEqual([{ id: 't1' }, null]);
    expect(repo.findBy).toHaveBeenCalledTimes(2);
  });

  it('transactionsByProductId agrupa por producto con una sola consulta', async () => {
    repo.find.mockResolvedValue([
      { id: 't1', productId: 'p1' },
      { id: 't2', productId: 'p2' },
      { id: 't3', productId: 'p1' },
    ]);
    const { transactionsByProductId } = service.create();

    const result = await Promise.all([
      transactionsByProductId.load('p1'),
      transactionsByProductId.load('p2'),
      transactionsByProductId.load('p3'),
    ]);

    expect(repo.find).toHaveBeenCalledTimes(1);
    expect(result.map((list) => list.map((t) => t.id))).toEqual([
      ['t1', 't3'],
      ['t2'],
      [],
    ]);
  });

  it('reviewsByTransactionId agrupa por transacción con una sola consulta', async () => {
    repo.find.mockResolvedValue([
      { id: 'r1', transactionId: 't1' },
      { id: 'r2', transactionId: 't1' },
    ]);
    const { reviewsByTransactionId } = service.create();

    const result = await Promise.all([
      reviewsByTransactionId.load('t1'),
      reviewsByTransactionId.load('t2'),
    ]);

    expect(repo.find).toHaveBeenCalledTimes(1);
    expect(result.map((list) => list.length)).toEqual([2, 0]);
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
