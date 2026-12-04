import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ToggleFavoriteArgs } from './toggle-favorite.args';
import { UpdateProductArgs } from './update-product.args';

const ID = '00000000-0000-4000-8000-000000000000';

async function failingFields<T extends object>(
  type: new () => T,
  plain: object,
): Promise<string[]> {
  const errors = await validate(plainToInstance(type, plain));
  return errors.map(({ property }) => property).sort();
}

describe('ToggleFavoriteArgs', () => {
  it('exige un UUID de producto', async () => {
    expect(await failingFields(ToggleFavoriteArgs, { productId: ID })).toEqual(
      [],
    );
    expect(
      await failingFields(ToggleFavoriteArgs, { productId: 'abc' }),
    ).toEqual(['productId']);
  });
});

describe('UpdateProductArgs', () => {
  it('valida el id y el input anidado', async () => {
    expect(
      await failingFields(UpdateProductArgs, { id: ID, input: { price: 100 } }),
    ).toEqual([]);
    expect(
      await failingFields(UpdateProductArgs, { id: 'x', input: {} }),
    ).toEqual(['id']);
    expect(
      await failingFields(UpdateProductArgs, {
        id: ID,
        input: { price: -5 },
      }),
    ).toEqual(['input']);
  });
});
