import { EntityManager } from 'typeorm';
import { User } from '../user/entities/user.entity';
import { Review } from './entities/review.entity';

/**
 * Recalcula `ratingAverage` (con dos decimales) y `reviewsCount` del usuario a
 * partir de todas las reseñas que ha recibido. Se llama después de crear,
 * editar o eliminar una reseña, dentro de la misma transacción de base de
 * datos, y desde el seed.
 *
 * Se recalcula desde cero en vez de sumar o restar: así el valor nunca se
 * desfasa aunque dos reseñas lleguen al mismo tiempo.
 */
export async function recalculateUserRating(
  manager: EntityManager,
  userId: string,
): Promise<void> {
  const row = await manager
    .createQueryBuilder(Review, 'review')
    .select('AVG(review.rating)', 'average')
    .addSelect('COUNT(*)', 'total')
    .where('review.targetUserId = :userId', { userId })
    .getRawOne<{ average: string | null; total: string }>();

  const total = Number(row?.total ?? 0);
  const average = total > 0 ? Number(row?.average ?? 0) : 0;

  await manager.update(User, userId, {
    ratingAverage: Math.round(average * 100) / 100,
    reviewsCount: total,
  });
}
