import { TransformFnParams } from 'class-transformer';

/** Quita los espacios externos; otros tipos pasan sin cambios al validador. */
export function trim({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : (value as unknown);
}

/** Normaliza un correo: sin espacios externos y en minúsculas. */
export function normalizeEmail({ value }: TransformFnParams): unknown {
  return typeof value === 'string'
    ? value.toLowerCase().trim()
    : (value as unknown);
}
