import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import DataLoader from 'dataloader';
import { DataSource, EntityTarget, FindOptionsWhere, In } from 'typeorm';
import { Product } from '../../product/entities/product.entity';
import { Review } from '../../review/entities/review.entity';
import { Transaction } from '../../transaction/entities/transaction.entity';
import { User } from '../../user/entities/user.entity';

/** Par (producto, usuario) por el que se pregunta si hay un favorito. */
export interface FavoriteKey {
  productId: string;
  userId: string;
}

/**
 * Loaders de una petición. C puede agregar más campos aquí.
 *
 * Se crean uno por petición (en el contexto de GraphQL) porque cachean lo que
 * cargan: compartirlos entre peticiones mostraría datos de un usuario a otro.
 */
export interface Loaders {
  /** Usuario por id; `null` si no existe. */
  userById: DataLoader<string, User | null>;
  /** Cantidad de usuarios que marcaron el producto como favorito. */
  favoritesCountByProductId: DataLoader<string, number>;
  /** ¿El usuario tiene el producto en favoritos? Alimenta `isFavorite`. */
  isFavoriteByKey: DataLoader<FavoriteKey, boolean, string>;
  /** Producto por id, en cualquier estado; `null` si no existe. */
  productById: DataLoader<string, Product | null>;
  /** Transacciones de un producto, de la más reciente a la más antigua. */
  transactionsByProductId: DataLoader<string, Transaction[]>;
  /** Transacción por id; `null` si no existe. */
  transactionById: DataLoader<string, Transaction | null>;
  /** Reseñas de una transacción (como máximo una por participante). */
  reviewsByTransactionId: DataLoader<string, Review[]>;
}

/**
 * Crea los DataLoader de cada petición.
 *
 * Sin DataLoader, GraphQL resuelve cada campo de relación por separado: una
 * lista de 20 productos con `seller` haría 1 consulta para los productos y 20
 * más para los vendedores (el problema N+1). DataLoader junta las claves que se
 * piden en el mismo ciclo del event loop y las resuelve con una sola consulta
 * (`WHERE id IN (...)`), sin repetir las que ya cargó en la petición.
 */
@Injectable()
export class LoadersService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /** Loaders nuevos; llamar una vez por petición. */
  create(): Loaders {
    return {
      userById: new DataLoader<string, User | null>((ids) =>
        this.loadUsers(ids),
      ),
      favoritesCountByProductId: new DataLoader<string, number>((ids) =>
        this.loadFavoritesCounts(ids),
      ),
      isFavoriteByKey: new DataLoader<FavoriteKey, boolean, string>(
        (keys) => this.loadIsFavorite(keys),
        { cacheKeyFn: ({ productId, userId }) => `${userId}:${productId}` },
      ),
      productById: new DataLoader<string, Product | null>((ids) =>
        this.loadByIds(Product, ids),
      ),
      transactionsByProductId: new DataLoader<string, Transaction[]>((ids) =>
        this.loadTransactionsByProduct(ids),
      ),
      transactionById: new DataLoader<string, Transaction | null>((ids) =>
        this.loadByIds(Transaction, ids),
      ),
      reviewsByTransactionId: new DataLoader<string, Review[]>((ids) =>
        this.loadReviewsByTransaction(ids),
      ),
    };
  }

  /** DataLoader exige devolver un resultado por clave y en el mismo orden. */
  private async loadUsers(ids: readonly string[]): Promise<(User | null)[]> {
    const users = await this.dataSource
      .getRepository(User)
      .findBy({ id: In([...ids]) });
    const byId = new Map(users.map((user) => [user.id, user]));
    return ids.map((id) => byId.get(id) ?? null);
  }

  /** Carga entidades por id con una sola consulta `WHERE id IN (...)`. */
  private async loadByIds<T extends { id: string }>(
    entity: EntityTarget<T>,
    ids: readonly string[],
  ): Promise<(T | null)[]> {
    const where = { id: In([...ids]) } as FindOptionsWhere<T>;
    const rows = await this.dataSource.getRepository<T>(entity).findBy(where);
    const byId = new Map(rows.map((row) => [row.id, row]));
    return ids.map((id) => byId.get(id) ?? null);
  }

  /** Agrupa las transacciones de varios productos; [] si un producto no tiene. */
  private async loadTransactionsByProduct(
    productIds: readonly string[],
  ): Promise<Transaction[][]> {
    const rows = await this.dataSource.getRepository(Transaction).find({
      where: { productId: In([...productIds]) },
      order: { createdAt: 'DESC', id: 'ASC' },
    });
    return this.groupBy(rows, productIds, (row) => row.productId);
  }

  /** Agrupa las reseñas de varias transacciones; [] si una no tiene. */
  private async loadReviewsByTransaction(
    transactionIds: readonly string[],
  ): Promise<Review[][]> {
    const rows = await this.dataSource.getRepository(Review).find({
      where: { transactionId: In([...transactionIds]) },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
    return this.groupBy(rows, transactionIds, (row) => row.transactionId);
  }

  /** Reparte filas por clave, en el orden de `keys`; [] para las claves sin filas. */
  private groupBy<T>(
    rows: T[],
    keys: readonly string[],
    keyOf: (row: T) => string,
  ): T[][] {
    const groups = new Map<string, T[]>();
    for (const row of rows) {
      const key = keyOf(row);
      const list = groups.get(key) ?? [];
      list.push(row);
      groups.set(key, list);
    }
    return keys.map((key) => groups.get(key) ?? []);
  }

  private async loadFavoritesCounts(
    productIds: readonly string[],
  ): Promise<number[]> {
    const rows: { productId: string; total: string }[] = await this.dataSource
      .createQueryBuilder()
      .select('f."productId"', 'productId')
      .addSelect('COUNT(*)', 'total')
      .from('product_favorites', 'f')
      .where('f."productId" IN (:...productIds)', { productIds })
      .groupBy('f."productId"')
      .getRawMany();
    const counts = new Map(rows.map((r) => [r.productId, Number(r.total)]));
    return productIds.map((id) => counts.get(id) ?? 0);
  }

  private async loadIsFavorite(
    keys: readonly FavoriteKey[],
  ): Promise<boolean[]> {
    const productIds = [...new Set(keys.map((k) => k.productId))];
    const userIds = [...new Set(keys.map((k) => k.userId))];
    const rows: { productId: string; userId: string }[] = await this.dataSource
      .createQueryBuilder()
      .select('f."productId"', 'productId')
      .addSelect('f."userId"', 'userId')
      .from('product_favorites', 'f')
      .where('f."productId" IN (:...productIds)', { productIds })
      .andWhere('f."userId" IN (:...userIds)', { userIds })
      .getRawMany();
    const found = new Set(rows.map((r) => `${r.userId}:${r.productId}`));
    return keys.map((k) => found.has(`${k.userId}:${k.productId}`));
  }
}
