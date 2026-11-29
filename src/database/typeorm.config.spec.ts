import { ConfigService } from '@nestjs/config';
import { typeOrmConfig } from './typeorm.config';

const configWith = (values: Record<string, string>) =>
  typeOrmConfig({
    get: (key: string) => values[key],
  } as unknown as ConfigService);

describe('typeOrmConfig', () => {
  it('nunca sincroniza el esquema en producción', () => {
    expect(
      configWith({ NODE_ENV: 'production', DB_SYNCHRONIZE: 'true' }),
    ).toMatchObject({ synchronize: false });
  });

  it('usa SSL en producción salvo que DB_SSL lo desactive', () => {
    expect(configWith({ NODE_ENV: 'production' })).toMatchObject({
      ssl: { rejectUnauthorized: false },
    });
    expect(
      configWith({ NODE_ENV: 'production', DB_SSL: 'false' }),
    ).toMatchObject({ ssl: false });
  });

  it('usa DATABASE_URL o las variables separadas', () => {
    expect(configWith({ DATABASE_URL: 'postgres://x' })).toMatchObject({
      url: 'postgres://x',
    });
    expect(configWith({ DB_HOST: 'db' })).toMatchObject({
      host: 'db',
      port: 5432,
    });
  });
});
