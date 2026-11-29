import { isURL, registerDecorator, ValidationOptions } from 'class-validator';

const PHOTO_DATA_URL =
  /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** URL http(s) de hasta 2048 caracteres o una foto subida como data URL. */
export function IsProfilePhoto(options?: ValidationOptions): PropertyDecorator {
  return (object: object, propertyName: string | symbol): void => {
    registerDecorator({
      name: 'isProfilePhoto',
      target: object.constructor,
      propertyName: String(propertyName),
      options: {
        message: `${String(propertyName)} must be an http(s) URL or an image data URL`,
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
            (value.length <= 300000 && PHOTO_DATA_URL.test(value))),
      },
    });
  };
}
