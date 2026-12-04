import { EntityManager } from 'typeorm';
import { toGeoJson } from '../product/interfaces/geo.interface';
import { Review } from '../review/entities/review.entity';
import { recalculateUserRating } from '../review/review-rating';
import { Transaction } from '../transaction/entities/transaction.entity';
import { seedReviews, seedTransactions } from './seed-data';

/**
 * Inserta las transacciones y reseñas de prueba si no existen y recalcula el
 * promedio de los usuarios reseñados. Es idempotente: el seed corre en cada
 * arranque del despliegue, así que una transacción o reseña que ya existe no
 * se toca (conserva lo que se haya hecho en la demo).
 */
export async function seedTransactionsAndReviews(
  manager: EntityManager,
): Promise<void> {
  for (const { meetingPoint, ...seedTransaction } of seedTransactions) {
    await manager
      .createQueryBuilder()
      .insert()
      .into(Transaction)
      .values({ ...seedTransaction, meetingPoint: toGeoJson(meetingPoint) })
      .orIgnore()
      .execute();
  }

  for (const seedReview of seedReviews) {
    await manager
      .createQueryBuilder()
      .insert()
      .into(Review)
      .values({ ...seedReview })
      .orIgnore()
      .execute();
  }

  const reviewed = new Set<string>(seedReviews.map((r) => r.targetUserId));
  for (const userId of reviewed) {
    await recalculateUserRating(manager, userId);
  }
}
