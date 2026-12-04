import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
} from 'class-validator';

/** ¿El valor es una fecha válida posterior al momento de la validación? */
export function isFutureDate(value: unknown, now: Date = new Date()): boolean {
  return (
    value instanceof Date &&
    !Number.isNaN(value.getTime()) &&
    value.getTime() > now.getTime()
  );
}

/**
 * Valida que una fecha esté en el futuro. Se usa junto con `@IsDate()`:
 * `@IsDate()` revisa el tipo y este decorador, que la fecha no haya pasado.
 *
 * @example
 * ```ts
 * @IsDate()
 * @IsFutureDate()
 * meetingAt: Date;
 * ```
 */
export function IsFutureDate(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target: object, propertyName: string | symbol): void => {
    registerDecorator({
      name: 'isFutureDate',
      target: target.constructor,
      propertyName: propertyName.toString(),
      options: validationOptions,
      validator: {
        validate: (value: unknown): boolean => isFutureDate(value),
        defaultMessage: (args?: ValidationArguments): string =>
          `${args?.property ?? 'La fecha'} debe ser una fecha futura`,
      },
    });
  };
}
