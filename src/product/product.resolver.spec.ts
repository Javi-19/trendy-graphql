import { ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { PaginationArgs } from '../common/args/pagination.args';
import { User } from '../user/entities/user.entity';
import { ProductsArgs } from './args/products.args';
import { Product } from './entities/product.entity';
import { CreateProductInput } from './inputs/create-product.input';
import { ProductResolver } from './product.resolver';
import { ProductService } from './product.service';

describe('ProductResolver', () => {
  const productService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    findMine: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    toggleFavorite: jest.fn(),
    findFavorites: jest.fn(),
    isFavorite: jest.fn(),
  };
  const resolver = new ProductResolver(
    productService as unknown as ProductService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('products delega el catálogo en el servicio', () => {
    const args = Object.assign(new ProductsArgs(), { search: 'bici' });
    void resolver.products(args);
    expect(productService.findAll).toHaveBeenCalledWith(args);
  });

  it('product busca por id', () => {
    void resolver.product({ id: 'p1' });
    expect(productService.findOne).toHaveBeenCalledWith('p1');
  });

  it('myProducts usa el usuario autenticado, no un id del cliente', () => {
    const pagination = new PaginationArgs();
    void resolver.myProducts({ id: 'user-1' } as User, pagination);
    expect(productService.findMine).toHaveBeenCalledWith('user-1', pagination);
  });

  it('createProduct publica con el id del usuario autenticado', () => {
    const user = { id: 'user-1' } as User;
    const input = { title: 'Bici' } as CreateProductInput;
    void resolver.createProduct(user, input);
    expect(productService.create).toHaveBeenCalledWith('user-1', input);
  });

  it('updateProduct pasa el id, el usuario y los cambios', () => {
    const user = { id: 'user-1' } as User;
    const input = { title: 'Nuevo' };
    void resolver.updateProduct(user, { id: 'p1', input });
    expect(productService.update).toHaveBeenCalledWith('p1', user, input);
  });

  it('deleteProduct retira el producto y devuelve true', async () => {
    const user = { id: 'user-1' } as User;
    productService.remove.mockResolvedValue(undefined);
    await expect(resolver.deleteProduct(user, { id: 'p1' })).resolves.toBe(
      true,
    );
    expect(productService.remove).toHaveBeenCalledWith('p1', user);
  });

  it('deleteProduct propaga el error del servicio', async () => {
    productService.remove.mockRejectedValue(new ForbiddenException());
    await expect(
      resolver.deleteProduct({ id: 'user-9' } as User, { id: 'p1' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('location entrega { lat, lng } a partir del GeoJSON [lng, lat]', () => {
    const product = {
      location: { type: 'Point', coordinates: [-76.5, 3.4] },
    } as Product;
    expect(resolver.location(product)).toEqual({ lat: 3.4, lng: -76.5 });
  });

  it.each([
    'products',
    'product',
    'myProducts',
    'createProduct',
    'updateProduct',
    'deleteProduct',
  ] as const)('%s exige autenticación', (method) => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      ResolverMethod(method),
    ) as unknown[];
    expect(guards).toHaveLength(2);
  });

  it('toggleFavorite usa el usuario autenticado', () => {
    void resolver.toggleFavorite({ id: 'user-1' } as User, { productId: 'p1' });
    expect(productService.toggleFavorite).toHaveBeenCalledWith('p1', 'user-1');
  });

  it('myFavorites pide los favoritos del usuario autenticado', () => {
    const pagination = new PaginationArgs();
    void resolver.myFavorites({ id: 'user-1' } as User, pagination);
    expect(productService.findFavorites).toHaveBeenCalledWith(
      'user-1',
      pagination,
    );
  });

  it('isFavorite se calcula para el usuario de la petición', () => {
    void resolver.isFavorite({ id: 'p1' } as Product, { id: 'user-1' } as User);
    expect(productService.isFavorite).toHaveBeenCalledWith('p1', 'user-1');
  });

  it('toggleFavorite y myFavorites exigen autenticación', () => {
    for (const name of ['toggleFavorite', 'myFavorites'] as const) {
      expect(
        Reflect.getMetadata(GUARDS_METADATA, ProductResolver.prototype[name]),
      ).toBeDefined();
    }
  });
});

const ResolverMethod = (name: keyof ProductResolver) =>
  ProductResolver.prototype[name];
