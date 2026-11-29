import { NestFactory, HttpAdapterHost } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { GqlExceptionFilter } from './common/errors/gql-exception.filter';
import { createValidationPipe } from './common/errors/validation-error';

/** Punto de entrada de la API. */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Las fotos de perfil pueden llegar como data URL.
  app.useBodyParser('json', { limit: '1mb' });
  app.enableCors();
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(
    new GqlExceptionFilter(app.get(HttpAdapterHost).httpAdapter),
  );

  await app.listen(Number(process.env.PORT) || 3000, '0.0.0.0');
}

void bootstrap();
