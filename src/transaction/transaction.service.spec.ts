import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { Product } from '../product/entities/product.entity';
import { ProductStatus } from '../product/enums/product-status.enum';
import { ProductService } from '../product/product.service';
import { User } from '../user/entities/user.entity';
import { ValidRoles } from '../user/enums/valid-roles.enum';
import { AdminTransactionsArgs } from './args/admin-transactions.args';
import { TransactionsArgs } from './args/transactions.args';
import { Transaction } from './entities/transaction.entity';
import { TransactionRole } from './enums/transaction-role.enum';
import { TransactionStatus } from './enums/transaction-status.enum';
import { ALLOWED_TRANSITIONS, TransactionService } from './transaction.service';

const buyer = { id: 'buyer', role: [ValidRoles.USER] } as User;
const seller = { id: 'seller', role: [ValidRoles.USER] } as User;
const stranger = { id: 'stranger', role: [ValidRoles.USER] } as User;
const admin = { id: 'admin', role: [ValidRoles.ADMIN] } as User;
const moderator = { id: 'mod', role: [ValidRoles.MODERATOR] } as User;

const makeTransaction = (status: TransactionStatus): Transaction =>
  ({
    id: 't1',
    productId: 'p1',
    buyerId: buyer.id,
    sellerId: seller.id,
    status,
  }) as Transaction;

const availableProduct = {
  id: 'p1',
  sellerId: seller.id,
  status: ProductStatus.AVAILABLE,
  neighborhoodId: 'granada',
} as Product;

/** Query builder encadenable que devuelve una página vacía. */
const makeQb = () => {
  const qb: Record<string, jest.Mock> = {};
  for (const m of [
    'where',
    'andWhere',
    'orderBy',
    'addOrderBy',
    'skip',
    'take',
  ]) {
    qb[m] = jest.fn().mockReturnValue(qb);
  }
  qb.getManyAndCount = jest.fn().mockResolvedValue([[], 0]);
  return qb;
};

describe('TransactionService', () => {
  const manager = {
    findOneBy: jest.fn(),
    update: jest.fn(),
    create: jest.fn((_entity: unknown, data: object) => data),
    save: jest.fn((entity: object) => Promise.resolve({ id: 't1', ...entity })),
  };
  const repository = {
    findOneBy: jest.fn(),
    save: jest.fn((entity: object) => Promise.resolve(entity)),
    createQueryBuilder: jest.fn(),
    manager: {
      transaction: jest.fn((work: (m: typeof manager) => unknown) =>
        work(manager),
      ),
    },
  };
  const productService = { invalidateFeedCache: jest.fn() };
  const service = new TransactionService(
    repository as unknown as Repository<Transaction>,
    productService as unknown as ProductService,
  );

  beforeEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('reserva el producto, crea la transacción PENDING e invalida la caché', async () => {
      manager.findOneBy.mockResolvedValue(availableProduct);
      manager.update.mockResolvedValue({ affected: 1 });

      const result = await service.create(buyer, {
        productId: 'p1',
        message: 'Hola',
      });

      expect(manager.update).toHaveBeenCalledWith(
        Product,
        { id: 'p1', status: ProductStatus.AVAILABLE },
        { status: ProductStatus.RESERVED },
      );
      expect(result).toMatchObject({
        buyerId: buyer.id,
        sellerId: seller.id,
        status: TransactionStatus.PENDING,
        message: 'Hola',
      });
      expect(productService.invalidateFeedCache).toHaveBeenCalledWith(
        'granada',
      );
    });

    it('no permite comprar el producto propio (FORBIDDEN)', async () => {
      manager.findOneBy.mockResolvedValue(availableProduct);
      await expect(
        service.create(seller, { productId: 'p1' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(manager.update).not.toHaveBeenCalled();
    });

    it('un producto ya reservado responde CONFLICT', async () => {
      manager.findOneBy.mockResolvedValue({
        ...availableProduct,
        status: ProductStatus.RESERVED,
      });
      manager.update.mockResolvedValue({ affected: 0 });
      await expect(
        service.create(buyer, { productId: 'p1' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('un producto inexistente o retirado responde NOT_FOUND', async () => {
      manager.findOneBy.mockResolvedValueOnce(null);
      await expect(
        service.create(buyer, { productId: 'p1' }),
      ).rejects.toBeInstanceOf(NotFoundException);

      manager.findOneBy.mockResolvedValueOnce({
        ...availableProduct,
        status: ProductStatus.REMOVED,
      });
      await expect(
        service.create(buyer, { productId: 'p1' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('la violación del índice único (carrera) se traduce a CONFLICT', async () => {
      repository.manager.transaction.mockRejectedValueOnce({ code: '23505' });
      await expect(
        service.create(buyer, { productId: 'p1' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('un error inesperado de la base es INTERNAL_SERVER_ERROR', async () => {
      repository.manager.transaction.mockRejectedValueOnce(new Error('db'));
      await expect(
        service.create(buyer, { productId: 'p1' }),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
    });
  });

  describe('updateStatus', () => {
    const arrange = (status: TransactionStatus) => {
      repository.findOneBy.mockResolvedValue(makeTransaction(status));
      manager.update.mockResolvedValue({ affected: 1 });
      manager.findOneBy.mockResolvedValue(availableProduct);
    };

    it('completar marca el producto SOLD y registra las confirmaciones', async () => {
      arrange(TransactionStatus.AGREED_POINT);

      await service.updateStatus('t1', buyer, TransactionStatus.COMPLETED);

      expect(manager.update).toHaveBeenCalledWith(
        Transaction,
        { id: 't1', status: TransactionStatus.AGREED_POINT },
        expect.objectContaining({
          status: TransactionStatus.COMPLETED,
          sellerConfirmedAt: expect.any(Date),
          buyerConfirmedAt: expect.any(Date),
        }),
      );
      expect(manager.update).toHaveBeenCalledWith(
        Product,
        { id: 'p1', status: ProductStatus.RESERVED },
        { status: ProductStatus.SOLD },
      );
      expect(productService.invalidateFeedCache).toHaveBeenCalledWith(
        'granada',
      );
    });

    it('cancelar libera el producto (vuelve a AVAILABLE)', async () => {
      arrange(TransactionStatus.PENDING);

      await service.updateStatus('t1', seller, TransactionStatus.CANCELLED);

      expect(manager.update).toHaveBeenCalledWith(
        Product,
        { id: 'p1', status: ProductStatus.RESERVED },
        { status: ProductStatus.AVAILABLE },
      );
    });

    it('completar dos veces es una transición inválida (BAD_USER_INPUT)', async () => {
      arrange(TransactionStatus.COMPLETED);
      await expect(
        service.updateStatus('t1', buyer, TransactionStatus.COMPLETED),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('no se puede saltar de PENDING a COMPLETED', async () => {
      arrange(TransactionStatus.PENDING);
      await expect(
        service.updateStatus('t1', buyer, TransactionStatus.COMPLETED),
      ).rejects.toThrow('Transición inválida: de PENDING a COMPLETED');
    });

    it('un tercero recibe FORBIDDEN y el ADMIN sí puede', async () => {
      arrange(TransactionStatus.PENDING);
      await expect(
        service.updateStatus('t1', stranger, TransactionStatus.CANCELLED),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        service.updateStatus('t1', admin, TransactionStatus.CANCELLED),
      ).resolves.toBeDefined();
    });

    it('si otra petición cambió el estado entretanto responde CONFLICT', async () => {
      arrange(TransactionStatus.PENDING);
      manager.update.mockResolvedValueOnce({ affected: 0 });
      await expect(
        service.updateStatus('t1', buyer, TransactionStatus.CANCELLED),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('una transacción inexistente responde NOT_FOUND', async () => {
      repository.findOneBy.mockResolvedValue(null);
      await expect(
        service.updateStatus('t9', buyer, TransactionStatus.CANCELLED),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('confirmMeetingPoint', () => {
    const input = {
      point: { lat: 3.45, lng: -76.53 },
      meetingAt: new Date('2099-01-01T10:00:00Z'),
    };

    it('guarda el punto como GeoJSON y pasa a AGREED_POINT', async () => {
      repository.findOneBy.mockResolvedValue(
        makeTransaction(TransactionStatus.PENDING),
      );

      const result = await service.confirmMeetingPoint('t1', seller, input);

      expect(result).toMatchObject({
        status: TransactionStatus.AGREED_POINT,
        meetingPoint: { type: 'Point', coordinates: [-76.53, 3.45] },
        meetingAt: input.meetingAt,
        proposedById: seller.id,
      });
      expect(result.agreedAt).toBeInstanceOf(Date);
    });

    it('solo los participantes pueden acordar el encuentro', async () => {
      repository.findOneBy.mockResolvedValue(
        makeTransaction(TransactionStatus.PENDING),
      );
      await expect(
        service.confirmMeetingPoint('t1', admin, input),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('no se puede acordar en una transacción cerrada', async () => {
      repository.findOneBy.mockResolvedValue(
        makeTransaction(TransactionStatus.CANCELLED),
      );
      await expect(
        service.confirmMeetingPoint('t1', buyer, input),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('consultas y permisos', () => {
    it('findOneForUser deja ver a los participantes y al ADMIN', async () => {
      repository.findOneBy.mockResolvedValue(
        makeTransaction(TransactionStatus.PENDING),
      );
      await expect(service.findOneForUser('t1', buyer)).resolves.toBeDefined();
      await expect(service.findOneForUser('t1', admin)).resolves.toBeDefined();
    });

    it('findOneForUser responde FORBIDDEN a un tercero, aunque sea MODERATOR', async () => {
      repository.findOneBy.mockResolvedValue(
        makeTransaction(TransactionStatus.PENDING),
      );
      await expect(
        service.findOneForUser('t1', stranger),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        service.findOneForUser('t1', moderator),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('findMine filtra por papel y estado, y pagina', async () => {
      const qb = makeQb();
      repository.createQueryBuilder.mockReturnValue(qb);
      const args = Object.assign(new TransactionsArgs(), {
        role: TransactionRole.SELLER,
        status: TransactionStatus.PENDING,
        page: 2,
        limit: 5,
      });

      const page = await service.findMine(seller, args);

      expect(qb.where).toHaveBeenCalledWith('t.sellerId = :userId', {
        userId: seller.id,
      });
      expect(qb.andWhere).toHaveBeenCalledWith('t.status = :status', {
        status: TransactionStatus.PENDING,
      });
      expect(qb.skip).toHaveBeenCalledWith(5);
      expect(page).toEqual({ items: [], total: 0, page: 2, limit: 5 });
    });

    it('findMine sin papel busca como comprador o vendedor', async () => {
      const qb = makeQb();
      repository.createQueryBuilder.mockReturnValue(qb);
      await service.findMine(buyer, new TransactionsArgs());
      expect(qb.where).toHaveBeenCalledWith(
        '(t.buyerId = :userId OR t.sellerId = :userId)',
        { userId: buyer.id },
      );

      const qbBuyer = makeQb();
      repository.createQueryBuilder.mockReturnValue(qbBuyer);
      await service.findMine(
        buyer,
        Object.assign(new TransactionsArgs(), { role: TransactionRole.BUYER }),
      );
      expect(qbBuyer.where).toHaveBeenCalledWith('t.buyerId = :userId', {
        userId: buyer.id,
      });
    });

    it('findAllAdmin aplica los filtros de estado, producto y usuario', async () => {
      const qb = makeQb();
      repository.createQueryBuilder.mockReturnValue(qb);
      await service.findAllAdmin(
        Object.assign(new AdminTransactionsArgs(), {
          status: TransactionStatus.COMPLETED,
          productId: 'p1',
          userId: 'u1',
        }),
      );
      expect(qb.andWhere).toHaveBeenCalledTimes(3);
    });

    it('la tabla de transiciones deja COMPLETED y CANCELLED como finales', () => {
      expect(ALLOWED_TRANSITIONS[TransactionStatus.COMPLETED]).toEqual([]);
      expect(ALLOWED_TRANSITIONS[TransactionStatus.CANCELLED]).toEqual([]);
    });
  });
});
