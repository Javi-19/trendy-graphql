import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { PaginationArgs } from '../../common/args/pagination.args';
import { TransactionStatus } from '../enums/transaction-status.enum';

/** Filtros de la consulta administrativa de transacciones. */
@ArgsType()
export class AdminTransactionsArgs extends PaginationArgs {
  @Field(() => TransactionStatus, {
    nullable: true,
    description: 'Solo las transacciones en este estado.',
  })
  @IsOptional()
  @IsEnum(TransactionStatus)
  status?: TransactionStatus;

  @Field(() => ID, {
    nullable: true,
    description: 'Solo las de este producto (UUID).',
  })
  @IsOptional()
  @IsUUID()
  productId?: string;

  @Field(() => ID, {
    nullable: true,
    description: 'Solo aquellas en las que participa este usuario (UUID).',
  })
  @IsOptional()
  @IsUUID()
  userId?: string;
}
