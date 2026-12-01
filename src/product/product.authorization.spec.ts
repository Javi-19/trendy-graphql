import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../user/entities/user.entity';
import { ValidRoles } from '../user/enums/valid-roles.enum';
import { Product } from './entities/product.entity';
import { ProductStatus } from './enums/product-status.enum';
import { ProductResolver } from './product.resolver';
import { ProductService } from './product.service';

/**
 * Resolver y servicio reales juntos (solo el repositorio es falso): comprueba
 * quién puede editar o retirar un producto desde la operación GraphQL.
 */
describe('ProductResolver: autorización del dueño y del ADMIN', () => {
  let resolver: ProductResolver;
  const product = {
    id: 'p1',
    sellerId: 'seller-1',
    title: 'Bici',
    status: ProductStatus.AVAILABLE,
    neighborhoodId: 'granada',
  } as Product;
  const repository = {
    findOneBy: jest.fn(),
    save: jest.fn((value: object) => Promise.resolve(value)),
    update: jest.fn(),
  };
  const userWith = (id: string, ...role: ValidRoles[]) =>
    ({ id, role }) as User;

  beforeEach(async () => {
    jest.clearAllMocks();
    repository.findOneBy.mockResolvedValue({ ...product });
    repository.update.mockResolvedValue({ affected: 1 });
    const moduleRef = await Test.createTestingModule({
      providers: [
        ProductService,
        ProductResolver,
        { provide: getRepositoryToken(Product), useValue: repository },
        { provide: ConfigService, useValue: { get: jest.fn() } },
      ],
    }).compile();
    resolver = moduleRef.get(ProductResolver);
  });

  it.each([
    ['el dueño', userWith('seller-1', ValidRoles.USER)],
    ['un ADMIN', userWith('admin-1', ValidRoles.ADMIN)],
    ['un MODERATOR', userWith('mod-1', ValidRoles.MODERATOR)],
  ])('%s puede editar el producto', async (_who, user) => {
    const result = await resolver.updateProduct(user, {
      id: 'p1',
      input: { title: 'Nuevo' },
    });
    expect(result.title).toBe('Nuevo');
  });

  it('otro usuario no puede editar y no se guarda nada', async () => {
    await expect(
      resolver.updateProduct(userWith('user-9', ValidRoles.USER), {
        id: 'p1',
        input: { title: 'Nuevo' },
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it.each([
    ['el dueño', userWith('seller-1', ValidRoles.USER)],
    ['un ADMIN', userWith('admin-1', ValidRoles.ADMIN)],
  ])('%s puede retirar el producto', async (_who, user) => {
    await expect(resolver.deleteProduct(user, { id: 'p1' })).resolves.toBe(
      true,
    );
    expect(repository.update).toHaveBeenCalledTimes(1);
  });

  it('otro usuario no puede retirar y no se actualiza nada', async () => {
    await expect(
      resolver.deleteProduct(userWith('user-9', ValidRoles.USER), {
        id: 'p1',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.update).not.toHaveBeenCalled();
  });
});
