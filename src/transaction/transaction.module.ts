import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserModule } from '../user/user.module';
import { Transaction } from './entities/transaction.entity';
import { TransactionResolver } from './transaction.resolver';
import { TransactionService } from './transaction.service';

/** Módulo 2: transacciones entre comprador y vendedor de un producto. */
@Module({
  imports: [TypeOrmModule.forFeature([Transaction]), UserModule],
  providers: [TransactionService, TransactionResolver],
  exports: [TypeOrmModule, TransactionService],
})
export class TransactionModule {}
