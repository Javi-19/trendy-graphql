import { PaginationArgs } from '../common/args/pagination.args';
import { User } from '../user/entities/user.entity';
import { ProductService } from './product.service';
import {
  PublicUserProductsResolver,
  UserProductsResolver,
} from './user-products.resolver';

describe('User.products', () => {
  const productService = { findAvailableBySeller: jest.fn() };
  const service = productService as unknown as ProductService;

  it.each([
    ['User', new UserProductsResolver(service)],
    ['PublicUser', new PublicUserProductsResolver(service)],
  ])(
    '%s.products lista los productos disponibles del usuario',
    (_, resolver) => {
      const pagination = new PaginationArgs();
      void resolver.products({ id: 'u1' } as User, pagination);
      expect(productService.findAvailableBySeller).toHaveBeenCalledWith(
        'u1',
        pagination,
      );
    },
  );
});
