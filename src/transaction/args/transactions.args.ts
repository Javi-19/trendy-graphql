import { ArgsType, Field } from '@nestjs/graphql';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationArgs } from '../../common/args/pagination.args';
import { TransactionRole } from '../enums/transaction-role.enum';
import { TransactionStatus } from '../enums/transaction-status.enum';

/** Filtros de mis transacciones. */
@ArgsType()
export class TransactionsArgs extends PaginationArgs {
  @Field(() => TransactionStatus, {
    nullable: true,
    description: 'Solo las transacciones en este estado.',
  })
  @IsOptional()
  @IsEnum(TransactionStatus)
  status?: TransactionStatus;

  @Field(() => TransactionRole, {
    nullable: true,
    description:
      'Solo en las que compro (BUYER) o vendo (SELLER). Sin valor, ambas.',
  })
  @IsOptional()
  @IsEnum(TransactionRole)
  role?: TransactionRole;
}
