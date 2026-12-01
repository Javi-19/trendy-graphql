import { registerEnumType } from '@nestjs/graphql';

/** Criterios de orden del catálogo. */
export enum ProductSort {
  RECENT = 'recent',
  PRICE_ASC = 'price_asc',
  PRICE_DESC = 'price_desc',
  DISTANCE = 'distance',
  POPULAR = 'popular',
}

registerEnumType(ProductSort, {
  name: 'ProductSort',
  description: 'Orden del catálogo de productos.',
  valuesMap: {
    RECENT: { description: 'Más recientes primero (por defecto).' },
    PRICE_ASC: { description: 'Precio de menor a mayor.' },
    PRICE_DESC: { description: 'Precio de mayor a menor.' },
    DISTANCE: { description: 'Más cercanos primero; requiere near.' },
    POPULAR: { description: 'Más favoritos y visitas primero.' },
  },
});
