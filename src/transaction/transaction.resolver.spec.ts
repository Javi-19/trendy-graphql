import { NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import type { Loaders } from '../common/loaders/loaders.service';
import { Product } from '../product/entities/product.entity';
import { User } from '../user/entities/user.entity';
import { ValidRoles } from '../user/enums/valid-roles.enum';
import { AdminTransactionsArgs } from './args/admin-transactions.args';
import { TransactionsArgs } from './args/transactions.args';
import { Transaction } from './entities/transaction.entity';
import { TransactionStatus } from './enums/transaction-status.enum';
import { ProductTransactionsResolver } from './product-transactions.resolver';
import { TransactionResolver } from './transaction.resolver';
import { TransactionService } from './transaction.service';

const user = { id: 'u1', role: [ValidRoles.USER] } as User;
const transaction = {
  id: 't1',
  productId: 'p1',
  buyerId: 'b1',
  sellerId: 's1',
  meetingPoint: null,
} as Transaction;

/** Loaders falsos: cada `load` es un mock que se configura en cada prueba. */
const makeLoaders = () =>
  ({
    userById: { load: jest.fn() },
    productById: { load: jest.fn() },
    transactionsByProductId: { load: jest.fn() },
    reviewsByTransactionId: { load: jest.fn() },
  }) as unknown as Loaders & Record<string, { load: jest.Mock }>;

describe('TransactionResolver', () => {
  const service = {
    findMine: jest.fn(),
    findOneForUser: jest.fn(),
    findAllAdmin: jest.fn(),
    create: jest.fn(),
    updateStatus: jest.fn(),
    confirmMeetingPoint: jest.fn(),
  };
  const resolver = new TransactionResolver(
    service as unknown as TransactionService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('myTransactions delega con el usuario autenticado', () => {
    const args = new TransactionsArgs();
    void resolver.myTransactions(user, args);
    expect(service.findMine).toHaveBeenCalledWith(user, args);
  });

  it('transaction pasa el id y el usuario para revisar el acceso', () => {
    void resolver.transaction(user, { id: 't1' });
    expect(service.findOneForUser).toHaveBeenCalledWith('t1', user);
  });

  it('adminTransactions delega los filtros', () => {
    const args = new AdminTransactionsArgs();
    void resolver.adminTransactions(args);
    expect(service.findAllAdmin).toHaveBeenCalledWith(args);
  });

  it('las mutations usan el usuario autenticado, no un id del cliente', () => {
    void resolver.createTransaction(user, { productId: 'p1' });
    expect(service.create).toHaveBeenCalledWith(user, { productId: 'p1' });

    void resolver.updateTransactionStatus(user, {
      id: 't1',
      input: { status: TransactionStatus.CANCELLED },
    });
    expect(service.updateStatus).toHaveBeenCalledWith(
      't1',
      user,
      TransactionStatus.CANCELLED,
    );

    const input = {
      point: { lat: 1, lng: 2 },
      meetingAt: new Date('2099-01-01'),
    };
    void resolver.confirmMeetingPoint(user, { id: 't1', input });
    expect(service.confirmMeetingPoint).toHaveBeenCalledWith('t1', user, input);
  });

  it('todas las operaciones exigen autenticación y adminTransactions el rol ADMIN', () => {
    const methods = [
      'myTransactions',
      'transaction',
      'adminTransactions',
      'createTransaction',
      'updateTransactionStatus',
      'confirmMeetingPoint',
    ] as const;
    for (const name of methods) {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        TransactionResolver.prototype[name],
      ) as unknown[];
      expect(guards).toHaveLength(2);
    }
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        TransactionResolver.prototype.adminTransactions,
      ),
    ).toEqual([ValidRoles.ADMIN]);
  });

  it('meetingPoint convierte el GeoJSON a { lat, lng } y respeta el null', () => {
    expect(resolver.meetingPoint(transaction)).toBeNull();
    expect(
      resolver.meetingPoint({
        ...transaction,
        meetingPoint: { type: 'Point', coordinates: [-76.5, 3.4] },
      } as Transaction),
    ).toEqual({ lat: 3.4, lng: -76.5 });
  });

  it('product, buyer y seller se cargan con DataLoader', async () => {
    const loaders = makeLoaders();
    loaders.productById.load.mockResolvedValue({ id: 'p1' });
    loaders.userById.load.mockImplementation((id: string) =>
      Promise.resolve({ id }),
    );

    await expect(resolver.product(transaction, loaders)).resolves.toEqual({
      id: 'p1',
    });
    await expect(resolver.buyer(transaction, loaders)).resolves.toEqual({
      id: 'b1',
    });
    await expect(resolver.seller(transaction, loaders)).resolves.toEqual({
      id: 's1',
    });
  });

  it('una relación que no existe responde NOT_FOUND', async () => {
    const loaders = makeLoaders();
    loaders.productById.load.mockResolvedValue(null);
    loaders.userById.load.mockResolvedValue(null);
    await expect(resolver.product(transaction, loaders)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(resolver.buyer(transaction, loaders)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('reviews usa el loader por transacción', async () => {
    const loaders = makeLoaders();
    loaders.reviewsByTransactionId.load.mockResolvedValue([{ id: 'r1' }]);
    await expect(resolver.reviews(transaction, loaders)).resolves.toEqual([
      { id: 'r1' },
    ]);
    expect(loaders.reviewsByTransactionId.load).toHaveBeenCalledWith('t1');
  });
});

describe('ProductTransactionsResolver', () => {
  const resolver = new ProductTransactionsResolver();
  const product = { id: 'p1', sellerId: 'owner' } as Product;

  it('el dueño del producto ve sus transacciones', async () => {
    const loaders = makeLoaders();
    loaders.transactionsByProductId.load.mockResolvedValue([transaction]);
    const owner = { id: 'owner', role: [ValidRoles.USER] } as User;
    await expect(
      resolver.transactions(product, owner, loaders),
    ).resolves.toEqual([transaction]);
  });

  it('el ADMIN también las ve', async () => {
    const loaders = makeLoaders();
    loaders.transactionsByProductId.load.mockResolvedValue([transaction]);
    const admin = { id: 'a', role: [ValidRoles.ADMIN] } as User;
    await expect(
      resolver.transactions(product, admin, loaders),
    ).resolves.toHaveLength(1);
  });

  it('para cualquier otro usuario la lista es vacía y no se consulta', async () => {
    const loaders = makeLoaders();
    await expect(
      resolver.transactions(product, user, loaders),
    ).resolves.toEqual([]);
    expect(loaders.transactionsByProductId.load).not.toHaveBeenCalled();
  });
});
