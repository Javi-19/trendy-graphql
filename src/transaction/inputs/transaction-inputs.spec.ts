import { ArgumentMetadata, BadRequestException } from '@nestjs/common';
import { createValidationPipe } from '../../common/errors/validation-error';
import { ConfirmMeetingPointArgs } from '../args/confirm-meeting-point.args';
import { TransactionsArgs } from '../args/transactions.args';
import { UpdateTransactionStatusArgs } from '../args/update-transaction-status.args';
import { ConfirmPointInput } from './confirm-point.input';
import { CreateTransactionInput } from './create-transaction.input';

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

const UUID = '6f9619ff-8b86-4011-b42d-00c04fc964ff';
const future = new Date(Date.now() + 86_400_000).toISOString();

describe('Inputs de transacciones', () => {
  it('CreateTransactionInput acepta un producto y recorta el mensaje', async () => {
    const value = (await validate(
      { productId: UUID, message: '  hola  ' },
      CreateTransactionInput,
    )) as CreateTransactionInput;
    expect(value.message).toBe('hola');
  });

  it('CreateTransactionInput rechaza un id que no es UUID y un mensaje largo', async () => {
    await expect(
      failingFields(
        { productId: 'abc', message: 'x'.repeat(501) },
        CreateTransactionInput,
      ),
    ).resolves.toEqual(['productId', 'message']);
  });

  it('ConfirmPointInput convierte la fecha y acepta una futura', async () => {
    const value = (await validate(
      { point: { lat: 3.4, lng: -76.5 }, meetingAt: future },
      ConfirmPointInput,
    )) as ConfirmPointInput;
    expect(value.meetingAt).toBeInstanceOf(Date);
  });

  it('ConfirmPointInput rechaza una fecha pasada y coordenadas fuera de rango', async () => {
    await expect(
      failingFields(
        {
          point: { lat: 120, lng: -200 },
          meetingAt: '2020-01-01T10:00:00Z',
        },
        ConfirmPointInput,
      ),
    ).resolves.toEqual(['point.lat', 'point.lng', 'meetingAt']);
  });

  it('UpdateTransactionStatusArgs rechaza un estado que no existe', async () => {
    await expect(
      failingFields(
        { id: UUID, input: { status: 'SHIPPED' } },
        UpdateTransactionStatusArgs,
      ),
    ).resolves.toEqual(['input.status']);
  });

  it('ConfirmMeetingPointArgs valida el id y el input anidado', async () => {
    await expect(
      failingFields(
        { id: 'x', input: { point: { lat: 1, lng: 1 }, meetingAt: future } },
        ConfirmMeetingPointArgs,
      ),
    ).resolves.toEqual(['id']);
  });

  it('TransactionsArgs rechaza un papel desconocido', async () => {
    await expect(
      failingFields({ role: 'OWNER' }, TransactionsArgs),
    ).resolves.toEqual(['role']);
  });
});
