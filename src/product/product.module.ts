import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserModule } from '../user/user.module';
import { Product } from './entities/product.entity';

/** Catálogo de productos y favoritos. */
@Module({
  imports: [TypeOrmModule.forFeature([Product]), UserModule],
  exports: [TypeOrmModule],
})
export class ProductModule {}
