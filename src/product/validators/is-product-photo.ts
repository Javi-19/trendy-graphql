import { isURL, registerDecorator, ValidationOptions } from 'class-validator';

const PHOTO_DATA_URL =
  /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
/** Fotos del catálogo de ejemplo que sirve el frontend. */
const CATALOG_PATH = /^\/images\/products\/[a-z0-9-]+\.jpg$/;

/**
 * Foto de producto: una URL http(s) (lo que pide el plan, `@IsUrl`), o los dos
 * formatos que ya usaba el frontend de REST: una imagen subida como data URL
 * (hasta 900 000 caracteres) o una ruta del catálogo de ejemplo.
 */
export function IsProductPhoto(options?: ValidationOptions): PropertyDecorator {
  return (object: object, propertyName: string | symbol): void => {
    registerDecorator({
      name: 'isProductPhoto',
      target: object.constructor,
      propertyName: String(propertyName),
      options: {
        message: `${String(propertyName)} must be an http(s) URL, an image data URL or a catalog image path`,
        ...options,
      },
      validator: {
        validate: (value: unknown): boolean =>
          typeof value === 'string' &&
          ((value.length <= 2048 &&
            isURL(value, {
              protocols: ['http', 'https'],
              require_protocol: true,
            })) ||
            CATALOG_PATH.test(value) ||
            (value.length <= 900000 && PHOTO_DATA_URL.test(value))),
      },
    });
  };
}
