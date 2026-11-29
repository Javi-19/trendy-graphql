import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ValidationError } from 'class-validator';

/** Errores de validación de un campo de la entrada. */
export interface FieldError {
  field: string;
  messages: string[];
}

export const VALIDATION_ERROR_MESSAGE = 'Los datos de entrada no son válidos';

/**
 * Aplana el árbol de errores de class-validator. Los campos anidados se
 * nombran con puntos (`location.lat`) y se omite el nombre del argumento
 * raíz, porque cada argumento se valida por separado.
 */
export function toFieldErrors(
  errors: ValidationError[],
  parent = '',
): FieldError[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own: FieldError[] = error.constraints
      ? [{ field, messages: Object.values(error.constraints) }]
      : [];

    return [...own, ...toFieldErrors(error.children ?? [], field)];
  });
}

/** ValidationPipe global: los fallos salen como BAD_USER_INPUT con `fields`. */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors: ValidationError[]) =>
      new BadRequestException({
        message: VALIDATION_ERROR_MESSAGE,
        fields: toFieldErrors(errors),
      }),
  });
}
