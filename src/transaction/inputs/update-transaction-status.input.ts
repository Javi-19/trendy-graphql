import { Field, InputType } from '@nestjs/graphql';
import { IsEnum } from 'class-validator';
import { TransactionStatus } from '../enums/transaction-status.enum';

/** Nuevo estado de una transacción. */
@InputType({
  description:
    'Nuevo estado. Transiciones permitidas: PENDING → CANCELLED, AGREED_POINT → COMPLETED y AGREED_POINT → CANCELLED. Para pasar a AGREED_POINT se usa confirmMeetingPoint.',
})
export class UpdateTransactionStatusInput {
  @Field(() => TransactionStatus, { description: 'Estado de destino.' })
  @IsEnum(TransactionStatus)
  status: TransactionStatus;
}
