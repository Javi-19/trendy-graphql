import { registerEnumType } from '@nestjs/graphql';

/** Estado de la publicación. */
export enum ProductStatus {
  AVAILABLE = 'AVAILABLE',
  RESERVED = 'RESERVED',
  SOLD = 'SOLD',
  REMOVED = 'REMOVED',
}

registerEnumType(ProductStatus, {
  name: 'ProductStatus',
  description: 'Estado de la publicación.',
  valuesMap: {
    AVAILABLE: { description: 'Disponible en el catálogo.' },
    RESERVED: { description: 'Reservado por una transacción en curso.' },
    SOLD: { description: 'Vendido o intercambiado.' },
    REMOVED: { description: 'Retirado (borrado lógico).' },
  },
});
