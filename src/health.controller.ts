import { Controller, Get } from '@nestjs/common';

/** Estado básico del servicio. */
export interface HealthStatus {
  status: 'ok';
  service: string;
  timestamp: string;
}

/**
 * Único endpoint REST de la API: lo usa Render como health check.
 * No verifica la conexión con la base de datos.
 */
@Controller('api/health')
export class HealthController {
  @Get()
  check(): HealthStatus {
    return {
      status: 'ok',
      service: 'trendy-graphql',
      timestamp: new Date().toISOString(),
    };
  }
}
