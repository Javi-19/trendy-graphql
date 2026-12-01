import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PaginationArgs } from '../common/args/pagination.args';
import { ProductsArgs } from './args/products.args';
import { Product } from './entities/product.entity';
import { ProductCondition } from './enums/product-condition.enum';
import { ProductSort } from './enums/product-sort.enum';
import { ProductStatus } from './enums/product-status.enum';
import { ProductService } from './product.service';

const makeProduct = (overrides: Partial<Product> = {}): Product =>
  ({
    id: 'p1',
    sellerId: 'seller-1',
    title: 'Bicicleta',
    description: 'Poco uso',
    price: 100,
    status: ProductStatus.AVAILABLE,
    neighborhoodId: 'granada',
    viewsCount: 3,
    location: { type: 'Point', coordinates: [-76.5, 3.4] },
    ...overrides,
  }) as Product;

/** Query builder encadenable; cada método devuelve el mismo objeto. */
const makeQb = (products: Product[] = [makeProduct()], raw: object[] = []) => {
  const qb: Record<string, jest.Mock> = {};
  for (const method of [
    'where',
    'andWhere',
    'addSelect',
    'orderBy',
    'addOrderBy',
    'offset',
    'limit',
  ]) {
    qb[method] = jest.fn().mockReturnValue(qb);
  }
  qb.getCount = jest.fn().mockResolvedValue(products.length);
  qb.getRawAndEntities = jest
    .fn()
    .mockResolvedValue({ entities: products, raw });
  qb.getMany = jest.fn().mockResolvedValue(products);
  return qb;
};

const makeArgs = (values: Partial<ProductsArgs> = {}): ProductsArgs =>
  Object.assign(new ProductsArgs(), values);

describe('ProductService', () => {
  let service: ProductService;
  let qb: ReturnType<typeof makeQb>;
  const repository = {
    createQueryBuilder: jest.fn(),
    findOneBy: jest.fn(),
    findAndCount: jest.fn(),
    increment: jest.fn(),
  };
  let ttl: string | undefined;

  const build = async (): Promise<void> => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        ProductService,
        { provide: getRepositoryToken(Product), useValue: repository },
        {
          provide: ConfigService,
          useValue: { get: jest.fn(() => ttl) },
        },
      ],
    }).compile();
    service = moduleRef.get(ProductService);
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    ttl = undefined;
    qb = makeQb();
    repository.createQueryBuilder.mockReturnValue(qb);
    await build();
  });

  describe('findAll', () => {
    it('lista solo productos AVAILABLE y pagina con skip y limit', async () => {
      // Arrange
      const args = makeArgs({ page: 3, limit: 10 });

      // Act
      const result = await service.findAll(args);

      // Assert
      expect(qb.where).toHaveBeenCalledWith('product.status = :status', {
        status: ProductStatus.AVAILABLE,
      });
      expect(qb.offset).toHaveBeenCalledWith(20);
      expect(qb.limit).toHaveBeenCalledWith(10);
      expect(result).toMatchObject({ total: 1, page: 3, limit: 10 });
    });

    it('filtra por barrio, categoría, condición y rango de precio', async () => {
      // Act
      await service.findAll(
        makeArgs({
          neighborhoodId: 'granada',
          category: 'Deportes',
          condition: ProductCondition.USED,
          minPrice: 10,
          maxPrice: 500,
        }),
      );

      // Assert
      const filters = qb.andWhere.mock.calls.map(([sql]) => sql);
      expect(filters).toEqual([
        'product.neighborhoodId = :neighborhoodId',
        'LOWER(product.category) = LOWER(:category)',
        'product.condition = :condition',
        'product.price >= :minPrice',
        'product.price <= :maxPrice',
      ]);
      expect(qb.andWhere).toHaveBeenCalledWith(
        'product.neighborhoodId = :neighborhoodId',
        { neighborhoodId: 'granada' },
      );
    });

    it('busca en título y descripción y escapa los comodines de LIKE', async () => {
      // Act
      await service.findAll(makeArgs({ search: '50%_off\\' }));

      // Assert
      expect(qb.andWhere).toHaveBeenCalledWith(
        '(product.title ILIKE :text OR product.description ILIKE :text)',
        { text: '%50\\%\\_off\\\\%' },
      );
    });

    it('trata los filtros null como si no se enviaran', async () => {
      // Act
      await service.findAll(
        makeArgs({
          search: null,
          neighborhoodId: null,
          minPrice: null,
          maxPrice: null,
          near: null,
        } as unknown as Partial<ProductsArgs>),
      );

      // Assert
      expect(qb.andWhere).not.toHaveBeenCalled();
      expect(qb.addSelect).not.toHaveBeenCalled();
    });

    it('con near filtra con ST_DWithin y agrega distanceKm en kilómetros', async () => {
      // Arrange
      qb = makeQb([makeProduct()], [{ distance: '1234.5' }]);
      repository.createQueryBuilder.mockReturnValue(qb);

      // Act
      const result = await service.findAll(
        makeArgs({
          near: { lat: 3.45, lng: -76.53, radius: 2 },
          sort: ProductSort.DISTANCE,
        }),
      );

      // Assert
      expect(qb.andWhere).toHaveBeenCalledWith(
        expect.stringContaining('ST_DWithin(product.location'),
        { lng: -76.53, lat: 3.45, meters: 2000 },
      );
      expect(qb.addSelect).toHaveBeenCalledWith(
        expect.stringContaining('ST_Distance'),
        'distance',
      );
      expect(qb.orderBy).toHaveBeenCalledWith('distance', 'ASC');
      expect(result.items[0].distanceKm).toBe(1.23);
    });

    it('sin near no agrega distanceKm', async () => {
      const result = await service.findAll(makeArgs());
      expect(result.items[0].distanceKm).toBeUndefined();
    });

    it.each([
      [ProductSort.RECENT, 'product.createdAt', 'DESC'],
      [ProductSort.PRICE_ASC, 'product.price', 'ASC'],
      [ProductSort.PRICE_DESC, 'product.price', 'DESC'],
      [ProductSort.POPULAR, 'product.viewsCount', 'DESC'],
    ])('ordena por %s', async (sort, column, direction) => {
      await service.findAll(makeArgs({ sort }));
      expect(qb.orderBy).toHaveBeenCalledWith(column, direction);
      expect(qb.addOrderBy).toHaveBeenCalledWith('product.id', 'ASC');
    });

    it('sort DISTANCE sin near responde 400', async () => {
      await expect(
        service.findAll(makeArgs({ sort: ProductSort.DISTANCE })),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('minPrice mayor que maxPrice responde 400', async () => {
      await expect(
        service.findAll(makeArgs({ minPrice: 500, maxPrice: 10 })),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    describe('caché del feed', () => {
      it('la segunda consulta igual sale de la caché', async () => {
        await service.findAll(makeArgs({ neighborhoodId: 'granada' }));
        await service.findAll(makeArgs({ neighborhoodId: 'granada' }));
        expect(repository.createQueryBuilder).toHaveBeenCalledTimes(1);
      });

      it('filtros distintos usan entradas distintas', async () => {
        await service.findAll(makeArgs({ page: 1 }));
        await service.findAll(makeArgs({ page: 2 }));
        await service.findAll(makeArgs({ search: 'Bici' }));
        await service.findAll(makeArgs({ search: 'bici' }));
        expect(repository.createQueryBuilder).toHaveBeenCalledTimes(3);
      });

      it('la clave incluye el barrio y la cercanía', () => {
        const key = service.buildFeedCacheKey(
          makeArgs({
            neighborhoodId: 'granada',
            near: { lat: 3.4, lng: -76.5, radius: 5 },
          }),
        );
        expect(key.startsWith('feed:granada:')).toBe(true);
        expect(key).toContain('[3.4,-76.5,5]');
        expect(service.buildFeedCacheKey(makeArgs())).toMatch(/^feed:all:/);
      });

      it('invalidar un barrio borra su entrada y la de "all", no la de otros', async () => {
        await service.findAll(makeArgs({ neighborhoodId: 'granada' }));
        await service.findAll(makeArgs({ neighborhoodId: 'ciudad-jardin' }));
        await service.findAll(makeArgs());
        expect(repository.createQueryBuilder).toHaveBeenCalledTimes(3);

        service.invalidateFeedCache('granada');
        await service.findAll(makeArgs({ neighborhoodId: 'granada' }));
        await service.findAll(makeArgs({ neighborhoodId: 'ciudad-jardin' }));
        await service.findAll(makeArgs());

        // Solo "granada" y "all" se consultaron otra vez.
        expect(repository.createQueryBuilder).toHaveBeenCalledTimes(5);
      });

      it('las entradas vencen según FEED_CACHE_TTL_SECONDS', async () => {
        ttl = '1';
        await build();
        jest.useFakeTimers();
        try {
          await service.findAll(makeArgs());
          jest.advanceTimersByTime(999);
          await service.findAll(makeArgs());
          expect(repository.createQueryBuilder).toHaveBeenCalledTimes(1);
          jest.advanceTimersByTime(2);
          await service.findAll(makeArgs());
          expect(repository.createQueryBuilder).toHaveBeenCalledTimes(2);
        } finally {
          jest.useRealTimers();
        }
      });

      it.each(['0', 'abc'])(
        'con FEED_CACHE_TTL_SECONDS=%s la caché queda apagada',
        async (value) => {
          ttl = value;
          await build();
          await service.findAll(makeArgs());
          await service.findAll(makeArgs());
          expect(repository.createQueryBuilder).toHaveBeenCalledTimes(2);
        },
      );

      it('guarda como máximo 500 entradas', async () => {
        for (let page = 1; page <= 501; page++) {
          await service.findAll(makeArgs({ page }));
        }
        // La primera página fue la más antigua y ya no está.
        repository.createQueryBuilder.mockClear();
        await service.findAll(makeArgs({ page: 1 }));
        expect(repository.createQueryBuilder).toHaveBeenCalledTimes(1);
        await service.findAll(makeArgs({ page: 501 }));
        expect(repository.createQueryBuilder).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('findOne', () => {
    it('devuelve el producto y suma una visita', async () => {
      // Arrange
      repository.findOneBy.mockResolvedValue(makeProduct({ viewsCount: 3 }));

      // Act
      const result = await service.findOne('p1');

      // Assert
      expect(repository.increment).toHaveBeenCalledWith(
        { id: 'p1' },
        'viewsCount',
        1,
      );
      expect(result.viewsCount).toBe(4);
    });

    it.each([
      ['no existe', null],
      ['está retirado', makeProduct({ status: ProductStatus.REMOVED })],
    ])('responde NOT_FOUND si %s, sin sumar visita', async (_label, found) => {
      repository.findOneBy.mockResolvedValue(found);
      await expect(service.findOne('p1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository.increment).not.toHaveBeenCalled();
    });

    it('un producto reservado o vendido sí se puede ver', async () => {
      repository.findOneBy.mockResolvedValue(
        makeProduct({ status: ProductStatus.SOLD }),
      );
      await expect(service.findOne('p1')).resolves.toMatchObject({
        status: ProductStatus.SOLD,
      });
    });
  });

  describe('findMine', () => {
    it('lista todos los estados del vendedor, paginados y en orden estable', async () => {
      // Arrange
      repository.findAndCount.mockResolvedValue([[makeProduct()], 7]);
      const pagination = Object.assign(new PaginationArgs(), {
        page: 2,
        limit: 5,
      });

      // Act
      const result = await service.findMine('seller-1', pagination);

      // Assert
      expect(repository.findAndCount).toHaveBeenCalledWith({
        where: { sellerId: 'seller-1' },
        order: { createdAt: 'DESC', id: 'ASC' },
        skip: 5,
        take: 5,
      });
      expect(result).toMatchObject({ total: 7, page: 2, limit: 5 });
    });
  });

  describe('findById', () => {
    it('devuelve el producto aunque esté retirado', async () => {
      repository.findOneBy.mockResolvedValue(
        makeProduct({ status: ProductStatus.REMOVED }),
      );
      await expect(service.findById('p1')).resolves.toMatchObject({
        status: ProductStatus.REMOVED,
      });
    });

    it('responde NOT_FOUND si no existe', async () => {
      repository.findOneBy.mockResolvedValue(null);
      await expect(service.findById('p1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('findNearby', () => {
    it('busca disponibles dentro del radio, del más cercano al más lejano', async () => {
      // Act
      const result = await service.findNearby({ lat: 3.4, lng: -76.5 }, 2, 10);

      // Assert
      expect(qb.andWhere).toHaveBeenCalledWith(
        expect.stringContaining('ST_DWithin'),
        { lng: -76.5, lat: 3.4, meters: 2000 },
      );
      expect(qb.orderBy).toHaveBeenCalledWith(
        expect.stringContaining('ST_Distance'),
        'ASC',
      );
      expect(qb.limit).toHaveBeenCalledWith(10);
      expect(result).toHaveLength(1);
    });

    it('usa 5 km y 50 resultados por defecto', async () => {
      await service.findNearby({ lat: 3.4, lng: -76.5 });
      expect(qb.andWhere).toHaveBeenCalledWith(expect.any(String), {
        lng: -76.5,
        lat: 3.4,
        meters: 5000,
      });
      expect(qb.limit).toHaveBeenCalledWith(50);
    });
  });
});
