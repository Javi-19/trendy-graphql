import { NotFoundException } from '@nestjs/common';
import { Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Loaders } from '../common/loaders/loaders.decorator';
import type { Loaders as LoadersType } from '../common/loaders/loaders.service';
import { Transaction } from '../transaction/entities/transaction.entity';
import { TransactionType } from '../transaction/types/transaction.type';
import { User } from '../user/entities/user.entity';
import { ValidRoles } from '../user/enums/valid-roles.enum';
import { PublicUserType } from '../user/types/public-user.type';
import { Review } from './entities/review.entity';
import { ReviewType } from './types/review.type';

/**
 * Relaciones de una reseña. Todas van por DataLoader: una lista de reseñas
 * hace una sola consulta de usuarios y una de transacciones.
 */
@Resolver(() => ReviewType)
export class ReviewRelationsResolver {
  /**
   * Las reseñas son públicas, pero la transacción no: trae el punto y la hora
   * del encuentro. Por eso solo la ven sus participantes y el ADMIN; para los
   * demás el campo es null.
   */
  @ResolveField(() => TransactionType, {
    nullable: true,
    description:
      'Transacción reseñada. Solo la ven sus participantes o un ADMIN; para los demás es null.',
  })
  async transaction(
    @Parent() review: Review,
    @CurrentUser() user: User,
    @Loaders() loaders: LoadersType,
  ): Promise<Transaction | null> {
    const transaction = await loaders.transactionById.load(
      review.transactionId,
    );
    if (!transaction) return null;

    const canSee =
      transaction.buyerId === user.id ||
      transaction.sellerId === user.id ||
      user.role.includes(ValidRoles.ADMIN);
    return canSee ? transaction : null;
  }

  @ResolveField(() => PublicUserType, {
    description: 'Autor de la reseña (datos públicos).',
  })
  reviewer(
    @Parent() review: Review,
    @Loaders() loaders: LoadersType,
  ): Promise<User> {
    return this.loadUser(loaders, review.reviewerId);
  }

  @ResolveField(() => PublicUserType, {
    description: 'Usuario reseñado (datos públicos).',
  })
  reviewed(
    @Parent() review: Review,
    @Loaders() loaders: LoadersType,
  ): Promise<User> {
    return this.loadUser(loaders, review.targetUserId);
  }

  private async loadUser(loaders: LoadersType, id: string): Promise<User> {
    const user = await loaders.userById.load(id);
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return user;
  }
}
