import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

/**
 * Opciones de conexión a PostgreSQL a partir de las variables de entorno.
 * En producción el esquema solo cambia mediante migraciones.
 */
export function typeOrmConfig(config: ConfigService): TypeOrmModuleOptions {
  const url = config.get<string>('DATABASE_URL');
  const isProduction = config.get<string>('NODE_ENV') === 'production';
  const synchronize =
    !isProduction && config.get<string>('DB_SYNCHRONIZE') === 'true';

  // DB_SSL reemplaza el valor por defecto, que depende del entorno.
  const sslSetting = config.get<string>('DB_SSL');
  const useSsl = sslSetting !== undefined ? sslSetting === 'true' : isProduction;

  return {
    type: 'postgres',
    ...(url
      ? { url }
      : {
          host: config.get<string>('DB_HOST'),
          port: Number(config.get<string>('DB_PORT') ?? 5432),
          database: config.get<string>('DB_NAME'),
          username: config.get<string>('DB_USERNAME'),
          password: config.get<string>('DB_PASSWORD'),
        }),
    ssl: useSsl ? { rejectUnauthorized: false } : false,
    // DB_LOGGING=true imprime cada consulta SQL (sirve para revisar el N+1).
    logging: config.get<string>('DB_LOGGING') === 'true',
    autoLoadEntities: true,
    synchronize,
    migrations: [__dirname + '/migrations/*{.ts,.js}'],
  };
}
