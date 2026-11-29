import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { GraphQLError } from 'graphql';
import { formatError, INTERNAL_ERROR_MESSAGE } from './format-error';

/** Simula lo que Apollo entrega a formatError cuando falla un resolver. */
function run(original: Error) {
  const wrapped = new GraphQLError(original.message, {
    originalError: original,
    path: ['operacion'],
  });

  return formatError(
    {
      message: original.message,
      path: ['operacion'],
      extensions: {
        code: 'INTERNAL_SERVER_ERROR',
        stacktrace: ['at secreto.ts:1'],
      },
    },
    wrapped,
  );
}

describe('formatError', () => {
  const previousEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = previousEnv;
  });

  it.each<[HttpException, string]>([
    [new BadRequestException('x'), 'BAD_USER_INPUT'],
    [new UnauthorizedException('x'), 'UNAUTHENTICATED'],
    [new ForbiddenException('x'), 'FORBIDDEN'],
    [new NotFoundException('x'), 'NOT_FOUND'],
    [new ConflictException('x'), 'CONFLICT'],
    [new HttpException('x', 418), 'INTERNAL_SERVER_ERROR'],
    [new InternalServerErrorException('x'), 'INTERNAL_SERVER_ERROR'],
  ])('traduce %s a %s', (exception, code) => {
    expect(run(exception).extensions?.code).toBe(code);
  });

  it('incluye el detalle por campo de la validación', () => {
    const fields = [{ field: 'email', messages: ['email must be an email'] }];

    const result = run(new BadRequestException({ message: 'x', fields }));

    expect(result.extensions?.fields).toEqual(fields);
  });

  it('en producción no filtra el stack ni el mensaje interno', () => {
    process.env.NODE_ENV = 'production';

    const result = run(new Error('contraseña de la base de datos'));

    expect(result.message).toBe(INTERNAL_ERROR_MESSAGE);
    expect(result.extensions).toEqual({ code: 'INTERNAL_SERVER_ERROR' });
  });

  it('fuera de producción conserva el stack para depurar', () => {
    process.env.NODE_ENV = 'test';

    expect(run(new Error('fallo')).extensions?.stacktrace).toBeDefined();
  });

  it('respeta los códigos de Apollo para peticiones mal formadas', () => {
    const error = new GraphQLError('Cannot query field', {
      extensions: { code: 'GRAPHQL_VALIDATION_FAILED' },
    });

    const result = formatError(error.toJSON(), error);

    expect(result.extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
  });
});
