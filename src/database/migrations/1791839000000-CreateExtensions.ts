import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Crea las extensiones que usa el esquema inicial. En Trendy las creaba TypeORM
 * al cargar las entidades; aquí se declaran para que las migraciones no
 * dependan de qué entidades estén registradas.
 */
export class CreateExtensions1791839000000 implements MigrationInterface {
  name = 'CreateExtensions1791839000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS postgis');
  }

  public async down(): Promise<void> {
    // Las extensiones pueden estar en uso por otros esquemas: no se eliminan.
  }
}
