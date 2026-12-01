import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserModule } from '../user/user.module';
import { Product } from './entities/product.entity';
import { ProductResolver } from './product.resolver';
import { ProductService } from './product.service';

/** Catálogo de productos y favoritos. */
@Module({
  imports: [TypeOrmModule.forFeature([Product]), UserModule],
  providers: [ProductService, ProductResolver],
  exports: [TypeOrmModule, ProductService],
})
export class ProductModule {}
