import { registerEnumType } from '@nestjs/graphql';

/** Papel del usuario autenticado en una transacción. */
export enum TransactionRole {
  BUYER = 'BUYER',
  SELLER = 'SELLER',
}

registerEnumType(TransactionRole, {
  name: 'TransactionRole',
  description: 'Papel del usuario en la transacción.',
  valuesMap: {
    BUYER: { description: 'Transacciones en las que compro.' },
    SELLER: { description: 'Transacciones en las que vendo.' },
  },
});
