import { ArgumentMetadata, BadRequestException } from '@nestjs/common';
import { createValidationPipe } from '../../common/errors/validation-error';
import { ProductsArgs } from '../args/products.args';
import { ProductCondition } from '../enums/product-condition.enum';
import { ProductSort } from '../enums/product-sort.enum';
import { CreateProductInput } from './create-product.input';
import { UpdateProductInput } from './update-product.input';

const validate = (value: object, metatype: ArgumentMetadata['metatype']) =>
  createValidationPipe().transform(value, { type: 'body', metatype });

/** Campos con error que devuelve el ValidationPipe. */
const failingFields = async (
  value: object,
  metatype: ArgumentMetadata['metatype'],
): Promise<string[]> => {
  try {
    await validate(value, metatype);
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    const body = (error as BadRequestException).getResponse() as {
      fields: { field: string }[];
    };
    return body.fields.map(({ field }) => field);
  }
  throw new Error('Se esperaba un error de validación');
};

const validProduct = {
  title: 'Bicicleta MTB',
  description: 'Rin 26, poco uso',
  price: 250000,
  category: 'deportes',
  condition: ProductCondition.LIKE_NEW,
  location: { lat: 3.4516, lng: -76.532 },
  neighborhoodId: 'granada',
};

describe('CreateProductInput', () => {
  it('acepta un producto válido y recorta los textos', async () => {
    await expect(
      validate(
        { ...validProduct, title: '  Bicicleta MTB  ' },
        CreateProductInput,
      ),
    ).resolves.toMatchObject({ title: 'Bicicleta MTB', price: 250000 });
  });

  it('un precio negativo falla en el campo price', async () => {
    await expect(
      failingFields({ ...validProduct, price: -1 }, CreateProductInput),
    ).resolves.toEqual(['price']);
  });

  it('el precio debe ser entero', async () => {
    await expect(
      failingFields({ ...validProduct, price: 10.5 }, CreateProductInput),
    ).resolves.toEqual(['price']);
  });

  it('valida los límites del título y la descripción', async () => {
    await expect(
      failingFields(
        {
          ...validProduct,
          title: 'ab',
          description: 'x'.repeat(1001),
        },
        CreateProductInput,
      ),
    ).resolves.toEqual(['title', 'description']);
    await expect(
      failingFields(
        { ...validProduct, title: 'x'.repeat(81) },
        CreateProductInput,
      ),
    ).resolves.toEqual(['title']);
  });

  it('valida la ubicación anidada', async () => {
    await expect(
      failingFields(
        { ...validProduct, location: { lat: 91, lng: -181 } },
        CreateProductInput,
      ),
    ).resolves.toEqual(['location.lat', 'location.lng']);
  });

  it('rechaza una condición inválida', async () => {
    await expect(
      failingFields({ ...validProduct, condition: 'ROTO' }, CreateProductInput),
    ).resolves.toEqual(['condition']);
  });

  it.each([
    'https://example.com/foto.jpg',
    '/images/products/bicicleta-mtb.jpg',
    'data:image/png;base64,iVBORw0KGgo=',
  ])('acepta la foto %s', async (photoUrl) => {
    await expect(
      validate({ ...validProduct, photoUrl }, CreateProductInput),
    ).resolves.toMatchObject({ photoUrl });
  });

  it.each(['no-es-url', 'ftp://example.com/x.jpg', 'javascript:alert(1)'])(
    'rechaza la foto %s',
    async (photoUrl) => {
      await expect(
        failingFields({ ...validProduct, photoUrl }, CreateProductInput),
      ).resolves.toEqual(['photoUrl']);
    },
  );
});

describe('UpdateProductInput', () => {
  it('todos los campos son opcionales y no se agregan valores por defecto', async () => {
    const result = (await validate(
      { title: 'Nuevo título' },
      UpdateProductInput,
    )) as UpdateProductInput;
    expect(result).toEqual({ title: 'Nuevo título' });
  });

  it('conserva las validaciones de creación', async () => {
    await expect(
      failingFields({ price: -5 }, UpdateProductInput),
    ).resolves.toEqual(['price']);
  });
});

describe('ProductsArgs', () => {
  it('usa RECENT, página 1 y 20 por página si no se indican', async () => {
    await expect(validate({}, ProductsArgs)).resolves.toMatchObject({
      sort: ProductSort.RECENT,
      page: 1,
      limit: 20,
    });
  });

  it('near usa un radio de 5 km por defecto', async () => {
    await expect(
      validate({ near: { lat: 3.45, lng: -76.53 } }, ProductsArgs),
    ).resolves.toMatchObject({ near: { lat: 3.45, lng: -76.53, radius: 5 } });
  });

  it('valida el radio, los precios y el orden', async () => {
    await expect(
      failingFields(
        {
          near: { lat: 3.45, lng: -76.53, radius: 80 },
          minPrice: -1,
          sort: 'cheap',
        },
        ProductsArgs,
      ),
    ).resolves.toEqual(['minPrice', 'near.radius', 'sort']);
  });
});
