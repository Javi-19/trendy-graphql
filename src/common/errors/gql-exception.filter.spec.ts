import {
  ArgumentsHost,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { GqlExceptionFilter } from './gql-exception.filter';

const host = (type: string) =>
  ({ getType: () => type }) as unknown as ArgumentsHost;

describe('GqlExceptionFilter', () => {
  const filter = new GqlExceptionFilter();
  let log: jest.SpyInstance;

  beforeEach(() => {
    log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  it('devuelve la excepción 4xx sin registrarla', () => {
    const exception = new NotFoundException();

    expect(filter.catch(exception, host('graphql'))).toBe(exception);
    expect(log).not.toHaveBeenCalled();
  });

  it.each([new InternalServerErrorException(), new Error('x'), 'texto'])(
    'registra en el log los errores 5xx (%s)',
    (exception) => {
      expect(filter.catch(exception, host('graphql'))).toBe(exception);
      expect(log).toHaveBeenCalledTimes(1);
    },
  );

  it('en REST delega en el filtro por defecto de Nest', () => {
    const base = jest
      .spyOn(BaseExceptionFilter.prototype, 'catch')
      .mockImplementation(() => {});

    filter.catch(new NotFoundException(), host('http'));

    expect(base).toHaveBeenCalled();
  });
});
