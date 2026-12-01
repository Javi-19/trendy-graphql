import { GUARDS_METADATA } from '@nestjs/common/constants';
import { PaginationArgs } from '../common/args/pagination.args';
import { User } from '../user/entities/user.entity';
import { ProductsArgs } from './args/products.args';
import { Product } from './entities/product.entity';
import { ProductResolver } from './product.resolver';
import { ProductService } from './product.service';

describe('ProductResolver', () => {
  const productService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    findMine: jest.fn(),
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

  it('location entrega { lat, lng } a partir del GeoJSON [lng, lat]', () => {
    const product = {
      location: { type: 'Point', coordinates: [-76.5, 3.4] },
    } as Product;
    expect(resolver.location(product)).toEqual({ lat: 3.4, lng: -76.5 });
  });

  it.each(['products', 'product', 'myProducts'] as const)(
    '%s exige autenticación',
    (method) => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        ResolverMethod(method),
      ) as unknown[];
      expect(guards).toHaveLength(2);
    },
  );
});

const ResolverMethod = (name: 'products' | 'product' | 'myProducts') =>
  ProductResolver.prototype[name];
