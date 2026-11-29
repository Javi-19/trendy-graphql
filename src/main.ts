import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

/** Punto de entrada de la API. */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  await app.listen(Number(process.env.PORT) || 3000, '0.0.0.0');
}

void bootstrap();
