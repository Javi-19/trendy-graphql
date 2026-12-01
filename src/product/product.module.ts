import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserModule } from '../user/user.module';
import { Product } from './entities/product.entity';
import { ProductResolver } from './product.resolver';
import { ProductService } from './product.service';
import {
  PublicUserProductsResolver,
  UserProductsResolver,
} from './user-products.resolver';

/** Catálogo de productos y favoritos. */
@Module({
  imports: [TypeOrmModule.forFeature([Product]), UserModule],
  providers: [
    ProductService,
    ProductResolver,
    UserProductsResolver,
    PublicUserProductsResolver,
  ],
  exports: [TypeOrmModule, ProductService],
})
export class ProductModule {}
