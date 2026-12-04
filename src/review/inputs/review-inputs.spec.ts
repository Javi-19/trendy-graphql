import { ArgumentMetadata, BadRequestException } from '@nestjs/common';
import { createValidationPipe } from '../../common/errors/validation-error';
import { ReviewsArgs } from '../args/reviews.args';
import { UpdateReviewArgs } from '../args/update-review.args';
import { CreateReviewInput } from './create-review.input';

const validate = (value: object, metatype: ArgumentMetadata['metatype']) =>
  createValidationPipe().transform(value, { type: 'body', metatype });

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

describe('Inputs de reseñas', () => {
  it('acepta una reseña válida y recorta el comentario', async () => {
    const value = (await validate(
      { transactionId: UUID, rating: 5, comment: '  Muy bien  ' },
      CreateReviewInput,
    )) as CreateReviewInput;
    expect(value.comment).toBe('Muy bien');
  });

  it('un rating de 6 o de 0 es BAD_USER_INPUT en el campo rating', async () => {
    await expect(
      failingFields({ transactionId: UUID, rating: 6 }, CreateReviewInput),
    ).resolves.toEqual(['rating']);
    await expect(
      failingFields({ transactionId: UUID, rating: 0 }, CreateReviewInput),
    ).resolves.toEqual(['rating']);
  });

  it('rechaza un rating decimal, un id inválido y un comentario largo', async () => {
    await expect(
      failingFields(
        { transactionId: 'x', rating: 4.5, comment: 'a'.repeat(501) },
        CreateReviewInput,
      ),
    ).resolves.toEqual(['transactionId', 'rating', 'comment']);
  });

  it('UpdateReviewArgs no permite cambiar la transacción', async () => {
    await expect(
      failingFields(
        { id: UUID, input: { transactionId: UUID } },
        UpdateReviewArgs,
      ),
    ).resolves.toEqual(['input.transactionId']);
  });

  it('UpdateReviewArgs conserva las validaciones del rating', async () => {
    await expect(
      failingFields({ id: UUID, input: { rating: 9 } }, UpdateReviewArgs),
    ).resolves.toEqual(['input.rating']);
  });

  it('ReviewsArgs exige UUID en los filtros', async () => {
    await expect(
      failingFields({ targetUserId: 'nope' }, ReviewsArgs),
    ).resolves.toEqual(['targetUserId']);
  });
});
