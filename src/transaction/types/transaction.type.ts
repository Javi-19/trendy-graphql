import { Field, ID, ObjectType } from '@nestjs/graphql';
import { GeoPointType } from '../../product/types/geo-point.type';
import { TransactionStatus } from '../enums/transaction-status.enum';

/**
 * Transacción tal como la ve un participante o el superadmin. `product`,
 * `buyer`, `seller` y `reviews` se resuelven aparte con DataLoader; el punto
 * de encuentro se guarda como GeoJSON y el resolver lo entrega como { lat, lng }.
 */
@ObjectType('Transaction', {
  description: 'Transacción entre un comprador y el vendedor de un producto.',
})
export class TransactionType {
  @Field(() => ID, { description: 'Identificador único.' })
  id: string;

  @Field(() => ID, { description: 'Producto que se intercambia.' })
  productId: string;

  @Field(() => ID, { description: 'Usuario que compra.' })
  buyerId: string;

  @Field(() => ID, { description: 'Usuario que vende (dueño del producto).' })
  sellerId: string;

  @Field(() => TransactionStatus, { description: 'Estado actual.' })
  status: TransactionStatus;

  @Field(() => String, {
    nullable: true,
    description: 'Mensaje del comprador al crear la transacción.',
  })
  message: string | null;

  @Field(() => GeoPointType, {
    nullable: true,
    description: 'Punto de encuentro acordado; null mientras no se confirme.',
  })
  meetingPoint: GeoPointType | null;

  @Field(() => Date, {
    nullable: true,
    description: 'Fecha y hora del encuentro; null mientras no se confirme.',
  })
  meetingAt: Date | null;

  @Field(() => ID, {
    nullable: true,
    description: 'Participante que confirmó el punto de encuentro actual.',
  })
  proposedById: string | null;

  @Field(() => Date, {
    nullable: true,
    description: 'Cuándo se confirmó el punto de encuentro.',
  })
  agreedAt: Date | null;

  @Field(() => Date, {
    nullable: true,
    description: 'Cuándo el vendedor confirmó la entrega.',
  })
  sellerConfirmedAt: Date | null;

  @Field(() => Date, {
    nullable: true,
    description: 'Cuándo el comprador confirmó que recibió el producto.',
  })
  buyerConfirmedAt: Date | null;

  @Field(() => Date, { description: 'Fecha de creación.' })
  createdAt: Date;

  @Field(() => Date, { description: 'Fecha de la última actualización.' })
  updatedAt: Date;
}
