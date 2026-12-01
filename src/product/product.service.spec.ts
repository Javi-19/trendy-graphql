import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PaginationArgs } from '../common/args/pagination.args';
import { User } from '../user/entities/user.entity';
import { ValidRoles } from '../user/enums/valid-roles.enum';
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
    create: jest.fn((value: object) => ({ ...value })),
    save: jest.fn((value: object) =>
      Promise.resolve({ id: 'new-1', ...value }),
    ),
    update: jest.fn(),
    manager: { createQueryBuilder: jest.fn() },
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
    repository.create.mockImplementation((value: object) => ({ ...value }));
    repository.save.mockImplementation((value: object) =>
      Promise.resolve({ id: 'new-1', ...value }),
    );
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

  describe('favoritos', () => {
    const makeChain = (result: object) => {
      const chain: Record<string, jest.Mock> = {};
      for (const m of [
        'delete',
        'from',
        'where',
        'insert',
        'into',
        'values',
        'orIgnore',
      ]) {
        chain[m] = jest.fn().mockReturnValue(chain);
      }
      chain.execute = jest.fn().mockResolvedValue(result);
      return chain;
    };

    describe('toggleFavorite', () => {
      it('desmarca cuando ya era favorito y no inserta', async () => {
        // Arrange
        const product = makeProduct();
        repository.findOneBy.mockResolvedValue(product);
        const del = makeChain({ affected: 1 });
        repository.manager.createQueryBuilder.mockReturnValueOnce(del);

        // Act
        const result = await service.toggleFavorite('p1', 'u1');

        // Assert
        expect(result).toBe(product);
        expect(del.from).toHaveBeenCalledWith('product_favorites');
        expect(repository.manager.createQueryBuilder).toHaveBeenCalledTimes(1);
      });

      it('marca con ON CONFLICT DO NOTHING cuando no era favorito', async () => {
        // Arrange
        repository.findOneBy.mockResolvedValue(makeProduct());
        const del = makeChain({ affected: 0 });
        const ins = makeChain({});
        repository.manager.createQueryBuilder
          .mockReturnValueOnce(del)
          .mockReturnValueOnce(ins);

        // Act
        await service.toggleFavorite('p1', 'u1');

        // Assert
        expect(ins.values).toHaveBeenCalledWith({
          productId: 'p1',
          userId: 'u1',
        });
        expect(ins.orIgnore).toHaveBeenCalled();
      });

      it('lanza NOT_FOUND si el producto no existe o fue retirado', async () => {
        repository.findOneBy.mockResolvedValueOnce(null);
        await expect(service.toggleFavorite('x', 'u1')).rejects.toBeInstanceOf(
          NotFoundException,
        );
        repository.findOneBy.mockResolvedValueOnce(
          makeProduct({ status: ProductStatus.REMOVED }),
        );
        await expect(service.toggleFavorite('p1', 'u1')).rejects.toBeInstanceOf(
          NotFoundException,
        );
        expect(repository.manager.createQueryBuilder).not.toHaveBeenCalled();
      });
    });

    describe('findFavorites', () => {
      it('lista solo los favoritos del usuario sin retirados, paginados', async () => {
        // Arrange
        const favQb: Record<string, jest.Mock> = {};
        for (const m of [
          'innerJoin',
          'where',
          'orderBy',
          'addOrderBy',
          'skip',
          'take',
        ]) {
          favQb[m] = jest.fn().mockReturnValue(favQb);
        }
        favQb.getManyAndCount = jest
          .fn()
          .mockResolvedValue([[makeProduct()], 3]);
        repository.createQueryBuilder.mockReturnValue(favQb);
        const pagination = Object.assign(new PaginationArgs(), {
          page: 2,
          limit: 1,
        });

        // Act
        const result = await service.findFavorites('u1', pagination);

        // Assert
        expect(favQb.innerJoin).toHaveBeenCalledWith(
          'product.favoritedBy',
          'fan',
          'fan.id = :userId',
          { userId: 'u1' },
        );
        expect(favQb.where).toHaveBeenCalledWith('product.status != :removed', {
          removed: ProductStatus.REMOVED,
        });
        expect(favQb.skip).toHaveBeenCalledWith(1);
        expect(result).toMatchObject({ total: 3, page: 2, limit: 1 });
      });
    });

    describe('findAvailableBySeller', () => {
      it('lista solo los AVAILABLE del vendedor, paginados y en orden estable', async () => {
        // Arrange
        repository.findAndCount.mockResolvedValue([[makeProduct()], 4]);
        const pagination = Object.assign(new PaginationArgs(), {
          page: 2,
          limit: 3,
        });

        // Act
        const result = await service.findAvailableBySeller('s1', pagination);

        // Assert
        expect(repository.findAndCount).toHaveBeenCalledWith({
          where: { sellerId: 's1', status: ProductStatus.AVAILABLE },
          order: { createdAt: 'DESC', id: 'ASC' },
          skip: 3,
          take: 3,
        });
        expect(result).toMatchObject({ total: 4, page: 2, limit: 3 });
      });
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
  describe('escritura', () => {
    const owner = { id: 'seller-1', role: [ValidRoles.USER] } as User;
    const stranger = { id: 'user-9', role: [ValidRoles.USER] } as User;
    const moderator = { id: 'mod-1', role: [ValidRoles.MODERATOR] } as User;
    const admin = { id: 'admin-1', role: [ValidRoles.ADMIN] } as User;

    const input = {
      title: 'Bicicleta MTB',
      description: 'Rin 26',
      category: 'deportes',
      condition: ProductCondition.LIKE_NEW,
      neighborhoodId: 'granada',
      location: { lat: 3.4516, lng: -76.532 },
    };

    /** Producto AVAILABLE del dueño; se invalida la caché del barrio al guardarlo. */
    const available = (overrides: Partial<Product> = {}) =>
      makeProduct({ sellerId: 'seller-1', ...overrides });

    describe('create', () => {
      it('publica el producto del usuario con valores por defecto y ubicación GeoJSON', async () => {
        // Act
        const result = await service.create('seller-1', input);

        // Assert
        expect(repository.create).toHaveBeenCalledWith({
          title: 'Bicicleta MTB',
          description: 'Rin 26',
          photoUrl: null,
          category: 'deportes',
          condition: ProductCondition.LIKE_NEW,
          neighborhoodId: 'granada',
          price: 0,
          acceptsBarter: false,
          estimatedWeightKg: null,
          sellerId: 'seller-1',
          status: ProductStatus.AVAILABLE,
          location: { type: 'Point', coordinates: [-76.532, 3.4516] },
        });
        expect(result.id).toBe('new-1');
      });

      it('no deja pasar campos ajenos como status, id o viewsCount', async () => {
        // Act
        await service.create('seller-1', {
          ...input,
          status: ProductStatus.SOLD,
          viewsCount: 99,
          id: 'forzado',
          sellerId: 'otro',
        } as never);

        // Assert
        const created = repository.create.mock.calls[0][0];
        expect(created).toMatchObject({
          status: ProductStatus.AVAILABLE,
          sellerId: 'seller-1',
        });
        expect(created).not.toHaveProperty('viewsCount');
        expect(created).not.toHaveProperty('id');
      });

      it('invalida la caché del barrio', async () => {
        await service.findAll(makeArgs({ neighborhoodId: 'granada' }));
        await service.create('seller-1', input);
        await service.findAll(makeArgs({ neighborhoodId: 'granada' }));
        expect(repository.createQueryBuilder).toHaveBeenCalledTimes(2);
      });

      it('si la base falla responde 500 sin mostrar el detalle', async () => {
        jest.spyOn(Logger.prototype, 'error').mockImplementation();
        repository.save.mockRejectedValue(new Error('conexión caída'));
        await expect(service.create('seller-1', input)).rejects.toBeInstanceOf(
          InternalServerErrorException,
        );
      });
    });

    describe('update', () => {
      it('el dueño edita solo los campos enviados', async () => {
        // Arrange
        const product = available();
        repository.findOneBy.mockResolvedValue(product);

        // Act
        const result = await service.update('p1', owner, {
          title: 'Nuevo título',
          price: 5000,
          description: undefined,
        });

        // Assert
        expect(result).toMatchObject({
          title: 'Nuevo título',
          price: 5000,
          description: 'Poco uso',
        });
        expect(repository.save).toHaveBeenCalledWith(product);
      });

      it('convierte la nueva ubicación a GeoJSON', async () => {
        repository.findOneBy.mockResolvedValue(available());
        const result = await service.update('p1', owner, {
          location: { lat: 3.5, lng: -76.6 },
        });
        expect(result.location).toEqual({
          type: 'Point',
          coordinates: [-76.6, 3.5],
        });
      });

      it('permite quitar la foto y el peso con null', async () => {
        repository.findOneBy.mockResolvedValue(
          available({ photoUrl: 'https://x.co/a.jpg', estimatedWeightKg: 4 }),
        );
        await expect(
          service.update('p1', owner, {
            photoUrl: null,
            estimatedWeightKg: null,
          }),
        ).resolves.toMatchObject({ photoUrl: null, estimatedWeightKg: null });
      });

      it.each(['title', 'price', 'condition', 'neighborhoodId', 'location'])(
        'rechaza %s en null con 400 que nombra el campo',
        async (field) => {
          repository.findOneBy.mockResolvedValue(available());
          const error = await service
            .update('p1', owner, { [field]: null } as never)
            .catch((e: BadRequestException) => e);
          expect(error).toBeInstanceOf(BadRequestException);
          expect((error as BadRequestException).getResponse()).toMatchObject({
            fields: [{ field }],
          });
          expect(repository.save).not.toHaveBeenCalled();
        },
      );

      it.each([
        ['un ADMIN', admin],
        ['un MODERATOR', moderator],
      ])('%s puede editar el producto de otro', async (_label, user) => {
        repository.findOneBy.mockResolvedValue(available());
        await expect(
          service.update('p1', user, { title: 'Moderado' }),
        ).resolves.toMatchObject({ title: 'Moderado' });
      });

      it('otro usuario recibe FORBIDDEN y no se guarda nada', async () => {
        repository.findOneBy.mockResolvedValue(available());
        await expect(
          service.update('p1', stranger, { title: 'Intruso' }),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(repository.save).not.toHaveBeenCalled();
      });

      it.each([ProductStatus.RESERVED, ProductStatus.SOLD])(
        'un producto %s responde CONFLICT',
        async (status) => {
          repository.findOneBy.mockResolvedValue(available({ status }));
          await expect(
            service.update('p1', owner, { title: 'Tarde' }),
          ).rejects.toBeInstanceOf(ConflictException);
        },
      );

      it.each([
        ['no existe', null],
        ['está retirado', available({ status: ProductStatus.REMOVED })],
      ])('responde NOT_FOUND si %s', async (_label, found) => {
        repository.findOneBy.mockResolvedValue(found);
        await expect(
          service.update('p1', owner, { title: 'X' }),
        ).rejects.toBeInstanceOf(NotFoundException);
      });

      it('al cambiar de barrio invalida la caché del barrio anterior y la del nuevo', async () => {
        repository.findOneBy.mockResolvedValue(available());
        await service.findAll(makeArgs({ neighborhoodId: 'granada' }));
        await service.findAll(makeArgs({ neighborhoodId: 'ciudad-jardin' }));
        await service.findAll(makeArgs({ neighborhoodId: 'otro-barrio' }));
        repository.createQueryBuilder.mockClear();

        await service.update('p1', owner, { neighborhoodId: 'ciudad-jardin' });
        await service.findAll(makeArgs({ neighborhoodId: 'granada' }));
        await service.findAll(makeArgs({ neighborhoodId: 'ciudad-jardin' }));
        await service.findAll(makeArgs({ neighborhoodId: 'otro-barrio' }));

        // El barrio anterior y el nuevo se consultan de nuevo; el otro sigue en caché.
        expect(repository.createQueryBuilder).toHaveBeenCalledTimes(2);
      });
    });

    describe('remove', () => {
      beforeEach(() => repository.update.mockResolvedValue({ affected: 1 }));

      it('el dueño retira el producto con un UPDATE condicional a AVAILABLE', async () => {
        repository.findOneBy.mockResolvedValue(available());
        await service.remove('p1', owner);
        expect(repository.update).toHaveBeenCalledWith(
          { id: 'p1', status: ProductStatus.AVAILABLE },
          { status: ProductStatus.REMOVED },
        );
      });

      it.each([
        ['un ADMIN', admin],
        ['un MODERATOR', moderator],
      ])('%s puede retirar el producto de otro', async (_label, user) => {
        repository.findOneBy.mockResolvedValue(available());
        await expect(service.remove('p1', user)).resolves.toBeUndefined();
        expect(repository.update).toHaveBeenCalled();
      });

      it('otro usuario recibe FORBIDDEN', async () => {
        repository.findOneBy.mockResolvedValue(available());
        await expect(service.remove('p1', stranger)).rejects.toBeInstanceOf(
          ForbiddenException,
        );
        expect(repository.update).not.toHaveBeenCalled();
      });

      it('un producto reservado (transacción activa) responde CONFLICT con el motivo', async () => {
        repository.findOneBy.mockResolvedValue(
          available({ status: ProductStatus.RESERVED }),
        );
        await expect(service.remove('p1', owner)).rejects.toThrow(
          /cancela la transacción activa/,
        );
        expect(repository.update).not.toHaveBeenCalled();
      });

      it('un producto vendido responde CONFLICT', async () => {
        repository.findOneBy.mockResolvedValue(
          available({ status: ProductStatus.SOLD }),
        );
        await expect(service.remove('p1', owner)).rejects.toBeInstanceOf(
          ConflictException,
        );
      });

      it.each([
        ['no existe', null],
        ['ya está retirado', available({ status: ProductStatus.REMOVED })],
      ])('responde NOT_FOUND si %s', async (_label, found) => {
        repository.findOneBy.mockResolvedValue(found);
        await expect(service.remove('p1', owner)).rejects.toBeInstanceOf(
          NotFoundException,
        );
      });

      it('si alguien lo reserva a la vez, gana la reserva y el retiro responde CONFLICT', async () => {
        // Arrange: se lee AVAILABLE, pero el UPDATE condicional no afecta filas.
        repository.findOneBy
          .mockResolvedValueOnce(available())
          .mockResolvedValueOnce(available({ status: ProductStatus.RESERVED }));
        repository.update.mockResolvedValue({ affected: 0 });

        // Act & Assert
        await expect(service.remove('p1', owner)).rejects.toThrow(
          /cancela la transacción activa/,
        );
      });

      it('invalida la caché del barrio', async () => {
        repository.findOneBy.mockResolvedValue(available());
        await service.findAll(makeArgs({ neighborhoodId: 'granada' }));
        await service.remove('p1', owner);
        await service.findAll(makeArgs({ neighborhoodId: 'granada' }));
        expect(repository.createQueryBuilder).toHaveBeenCalledTimes(2);
      });
    });
  });
});
