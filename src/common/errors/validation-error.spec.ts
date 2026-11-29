import { ArgumentMetadata, BadRequestException } from '@nestjs/common';
import { RegisterInput } from '../../auth/inputs/register.input';
import { UpdateMeInput } from '../../user/inputs/update-me.input';
import { PaginationArgs } from '../args/pagination.args';
import { createValidationPipe, toFieldErrors } from './validation-error';

const validate = (value: object, metatype: ArgumentMetadata['metatype']) =>
  createValidationPipe().transform(value, { type: 'body', metatype });

describe('validación de entradas', () => {
  it('nombra los campos anidados con puntos', () => {
    expect(
      toFieldErrors([
        {
          property: 'location',
          children: [{ property: 'lat', constraints: { max: 'muy grande' } }],
        },
      ]),
    ).toEqual([{ field: 'location.lat', messages: ['muy grande'] }]);
  });

  it('rechaza un registro inválido indicando los campos', async () => {
    const result = validate(
      { email: 'no-es-correo', password: '1', fullName: 'Ana' },
      RegisterInput,
    );

    await expect(result).rejects.toBeInstanceOf(BadRequestException);
    await result.catch((error: BadRequestException) => {
      const body = error.getResponse() as { fields: { field: string }[] };
      expect(body.fields.map(({ field }) => field)).toEqual([
        'email',
        'password',
      ]);
    });
  });

  it('normaliza el correo y el nombre del registro', async () => {
    await expect(
      validate(
        {
          email: ' ANA@Example.com ',
          password: 'Password1',
          fullName: ' Ana ',
        },
        RegisterInput,
      ),
    ).resolves.toMatchObject({ email: 'ana@example.com', fullName: 'Ana' });
  });

  it('updateMe no admite fullName en null, pero sí quitar la foto', async () => {
    await expect(
      validate({ fullName: null }, UpdateMeInput),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      validate({ photoUrl: null }, UpdateMeInput),
    ).resolves.toMatchObject({ photoUrl: null });
  });

  it('limita la paginación y calcula skip', async () => {
    await expect(
      validate({ page: 1, limit: 101 }, PaginationArgs),
    ).rejects.toBeInstanceOf(BadRequestException);

    const args = (await validate(
      { page: 3, limit: 10 },
      PaginationArgs,
    )) as PaginationArgs;
    expect(args.skip).toBe(20);
  });
});
