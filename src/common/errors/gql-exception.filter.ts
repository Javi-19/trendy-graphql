import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';

/**
 * Registra en el log los errores 5xx. En GraphQL devuelve la excepción para
 * que `formatError` le dé formato; en REST (health check) usa el filtro
 * por defecto de Nest.
 */
@Catch()
export class GqlExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(GqlExceptionFilter.name);

  override catch(exception: unknown, host: ArgumentsHost): unknown {
    if (host.getType<string>() !== 'graphql') {
      super.catch(exception, host);
      return undefined;
    }

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    if (status >= 500) {
      this.logger.error(
        exception instanceof Error ? exception.message : String(exception),
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    return exception;
  }
}
