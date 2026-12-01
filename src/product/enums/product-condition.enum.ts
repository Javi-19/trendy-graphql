import { registerEnumType } from '@nestjs/graphql';

/** Estado físico del producto. Los valores guardados en la base son en español. */
export enum ProductCondition {
  NEW = 'NUEVO',
  LIKE_NEW = 'COMO_NUEVO',
  USED = 'USADO',
}

registerEnumType(ProductCondition, {
  name: 'ProductCondition',
  description: 'Estado físico del producto.',
  valuesMap: {
    NEW: { description: 'Nuevo, sin usar.' },
    LIKE_NEW: { description: 'Usado, pero como nuevo.' },
    USED: { description: 'Usado, con señales de uso.' },
  },
});
