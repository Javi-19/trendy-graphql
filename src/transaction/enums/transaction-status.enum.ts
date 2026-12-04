import { registerEnumType } from '@nestjs/graphql';

/**
 * Estado de una transacción. Los valores son los que ya guarda la base de
 * datos de Trendy (migraciones InitialSchema y UniqueActiveTransactionPerProduct).
 *
 * Ciclo de vida:
 * `PENDING` → (confirmMeetingPoint) → `AGREED_POINT` → `COMPLETED`.
 * `PENDING` y `AGREED_POINT` también pueden pasar a `CANCELLED`.
 */
export enum TransactionStatus {
  PENDING = 'PENDING',
  AGREED_POINT = 'AGREED_POINT',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

/** Estados en los que la transacción sigue en curso y reserva el producto. */
export const ACTIVE_TRANSACTION_STATUSES: readonly TransactionStatus[] = [
  TransactionStatus.PENDING,
  TransactionStatus.AGREED_POINT,
];

registerEnumType(TransactionStatus, {
  name: 'TransactionStatus',
  description: 'Estado de una transacción entre comprador y vendedor.',
  valuesMap: {
    PENDING: {
      description:
        'Creada por el comprador; falta acordar el punto de encuentro.',
    },
    AGREED_POINT: {
      description: 'Punto y fecha de encuentro confirmados.',
    },
    COMPLETED: {
      description: 'Intercambio realizado; el producto queda vendido.',
    },
    CANCELLED: {
      description: 'Cancelada; el producto vuelve a estar disponible.',
    },
  },
});
