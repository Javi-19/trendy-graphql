import { unwrapResolverError } from '@apollo/server/errors';
import { HttpException } from '@nestjs/common';
import { GraphQLFormattedError } from 'graphql';
import { ErrorCode, errorCodeFromStatus } from './error-code.enum';
import { FieldError } from './validation-error';

export const INTERNAL_ERROR_MESSAGE = 'Error interno del servidor';

/** Códigos que Apollo asigna a fallos de la propia petición del cliente. */
const APOLLO_CLIENT_CODES: ReadonlySet<string> = new Set([
  'GRAPHQL_PARSE_FAILED',
  'GRAPHQL_VALIDATION_FAILED',
  'BAD_USER_INPUT',
  'BAD_REQUEST',
  'OPERATION_RESOLUTION_FAILURE',
  'PERSISTED_QUERY_NOT_FOUND',
  'PERSISTED_QUERY_NOT_SUPPORTED',
]);

interface HttpErrorBody {
  message?: string | string[];
  fields?: FieldError[];
}

function readHttpError(exception: HttpException): {
  message: string;
  fields?: FieldError[];
} {
  const response = exception.getResponse();

  if (typeof response === 'string') {
    return { message: response };
  }

  const { message, fields } = response as HttpErrorBody;

  return {
    message: Array.isArray(message)
      ? message.join('. ')
      : (message ?? exception.message),
    fields,
  };
}

/**
 * `formatError` global: da a todos los errores la misma forma, con un
 * `extensions.code` estable. En producción oculta el stacktrace y el detalle
 * de los errores internos.
 */
export function formatError(
  formatted: GraphQLFormattedError,
  error: unknown,
): GraphQLFormattedError {
  const isProduction = process.env.NODE_ENV === 'production';
  const original = unwrapResolverError(error);
  const apolloCode = formatted.extensions?.code;

  let message = formatted.message;
  let code: string;
  let fields: FieldError[] | undefined;

  if (original instanceof HttpException) {
    code = errorCodeFromStatus(original.getStatus());
    ({ message, fields } = readHttpError(original));
  } else if (
    typeof apolloCode === 'string' &&
    APOLLO_CLIENT_CODES.has(apolloCode)
  ) {
    code = apolloCode;
  } else {
    code = ErrorCode.INTERNAL_SERVER_ERROR;
  }

  if (isProduction && code === ErrorCode.INTERNAL_SERVER_ERROR) {
    message = INTERNAL_ERROR_MESSAGE;
  }

  const stacktrace = isProduction
    ? undefined
    : formatted.extensions?.stacktrace;

  return {
    message,
    locations: formatted.locations,
    path: formatted.path,
    extensions: {
      code,
      ...(fields ? { fields } : {}),
      ...(stacktrace ? { stacktrace } : {}),
    },
  };
}
