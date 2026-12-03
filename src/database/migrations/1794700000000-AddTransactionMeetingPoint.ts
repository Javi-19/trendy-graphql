import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Fase 3 · Punto de encuentro geográfico de una transacción.
 *
 * Trendy REST guardaba solo el id de un punto seguro (`safePointId`). La API
 * GraphQL confirma el encuentro con coordenadas, así que se agrega una columna
 * PostGIS opcional. La fecha sigue en la columna existente `scheduledTime`.
 */
export class AddTransactionMeetingPoint1794700000000
  implements MigrationInterface
{
  name = 'AddTransactionMeetingPoint1794700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transaction" ADD "meetingPoint" geography(Point,4326)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transaction" DROP COLUMN "meetingPoint"`,
    );
  }
}
