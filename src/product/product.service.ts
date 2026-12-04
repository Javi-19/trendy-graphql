import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { PaginationArgs } from '../common/args/pagination.args';
import { IPaginated } from '../common/types/paginated.type';
import { User } from '../user/entities/user.entity';
import { ValidRoles } from '../user/enums/valid-roles.enum';
import { DEFAULT_RADIUS_KM, ProductsArgs } from './args/products.args';
import { Product } from './entities/product.entity';
import { ProductSort } from './enums/product-sort.enum';
import { ProductStatus } from './enums/product-status.enum';
import { CreateProductInput } from './inputs/create-product.input';
import { UpdateProductInput } from './inputs/update-product.input';
import { GeoPoint, toGeoJson } from './interfaces/geo.interface';

/** Producto del catálogo; `distanceKm` solo existe si se buscó con `near`. */
export type CatalogProduct = Product & { distanceKm?: number };

/** Segundos que se guarda el catálogo en memoria si no hay variable de entorno. */
const DEFAULT_FEED_CACHE_TTL_SECONDS = 30;
const MAX_CACHE_ENTRIES = 500;
/** Punto PostGIS construido con los parámetros :lng y :lat. */
const POINT_SQL = 'ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography';

/**
 * Campos que se pueden editar. id, sellerId, status y los contadores nunca se
 * copian, aunque lleguen al servicio.
 */
const EDITABLE_FIELDS = [
  'title',
  'description',
  'photoUrl',
  'category',
  'condition',
  'neighborhoodId',
  'price',
  'acceptsBarter',
  'estimatedWeightKg',
] as const;

/** Únicos campos que admiten `null` al editar (columnas anulables). */
const NULLABLE_FIELDS: ReadonlySet<string> = new Set([
  'photoUrl',
  'estimatedWeightKg',
]);

interface CacheEntry {
  expiresAt: number;
  value: IPaginated<CatalogProduct>;
}

/** Consultas del catálogo de productos y caché del feed. */
@Injectable()
export class ProductService {
  private readonly logger = new Logger(ProductService.name);

  /**
   * Caché del catálogo en memoria (clave → página). Tiene la misma interfaz que
   * tendría Redis: buildFeedCacheKey e invalidateFeedCache.
   */
  private readonly feedCache = new Map<string, CacheEntry>();
  private readonly feedCacheTtlMs: number;

  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    config: ConfigService,
  ) {
    const seconds = Number(
      config.get<string>('FEED_CACHE_TTL_SECONDS') ??
        DEFAULT_FEED_CACHE_TTL_SECONDS,
    );
    // Un valor que no es número equivale a la caché apagada, no a NaN.
    this.feedCacheTtlMs = Number.isFinite(seconds) ? seconds * 1000 : 0;
  }

  // ───────────────────────── Consultas ─────────────────────────

  /**
   * Catálogo hiperlocal: solo productos AVAILABLE, con filtros, cercanía,
   * orden y paginación. El resultado se guarda en caché unos segundos.
   */
  async findAll(args: ProductsArgs): Promise<IPaginated<CatalogProduct>> {
    const { search, neighborhoodId, category, condition, near } = args;
    const { minPrice, maxPrice, sort, page, limit } = args;

    if (sort === ProductSort.DISTANCE && !near) {
      throw new BadRequestException('sort DISTANCE requiere near');
    }
    if (minPrice != null && maxPrice != null && minPrice > maxPrice) {
      throw new BadRequestException('minPrice no puede ser mayor que maxPrice');
    }

    const cacheKey = this.buildFeedCacheKey(args);
    const cached = this.feedCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.value;

    const qb = this.productRepository
      .createQueryBuilder('product')
      .where('product.status = :status', { status: ProductStatus.AVAILABLE });

    if (neighborhoodId) {
      qb.andWhere('product.neighborhoodId = :neighborhoodId', {
        neighborhoodId,
      });
    }
    if (search) {
      // Los comodines de LIKE escritos por la persona se buscan como texto.
      const text = `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      qb.andWhere(
        '(product.title ILIKE :text OR product.description ILIKE :text)',
        { text },
      );
    }
    if (category) {
      qb.andWhere('LOWER(product.category) = LOWER(:category)', { category });
    }
    if (condition) {
      qb.andWhere('product.condition = :condition', { condition });
    }
    if (minPrice != null) {
      qb.andWhere('product.price >= :minPrice', { minPrice });
    }
    if (maxPrice != null) {
      qb.andWhere('product.price <= :maxPrice', { maxPrice });
    }
    if (near) {
      qb.andWhere(`ST_DWithin(product.location, ${POINT_SQL}, :meters)`, {
        lng: near.lng,
        lat: near.lat,
        meters: near.radius * 1000,
      });
    }

    const total = await qb.getCount();

    if (near) {
      qb.addSelect(`ST_Distance(product.location, ${POINT_SQL})`, 'distance');
    }
    this.applySort(qb, sort);

    const { entities, raw } = await qb
      .offset(args.skip)
      .limit(limit)
      .getRawAndEntities<{ distance?: string }>();

    const items: CatalogProduct[] = entities.map((product, i) =>
      near
        ? Object.assign(product, {
            // Metros de PostGIS a kilómetros con dos decimales.
            distanceKm:
              Math.round((Number(raw[i].distance) / 1000) * 100) / 100,
          })
        : product,
    );

    const result: IPaginated<CatalogProduct> = { items, total, page, limit };
    this.storeInCache(cacheKey, result);
    return result;
  }

  /** Detalle de un producto publicado (no retirado). Suma una visita. */
  async findOne(id: string): Promise<Product> {
    const product = await this.productRepository.findOneBy({ id });

    if (!product || product.status === ProductStatus.REMOVED) {
      throw new NotFoundException(`Product with id ${id} not found`);
    }

    await this.productRepository.increment({ id }, 'viewsCount', 1);
    product.viewsCount += 1;
    return product;
  }

  /** Publicaciones de un vendedor en cualquier estado, incluidas las retiradas. */
  async findMine(
    sellerId: string,
    pagination: PaginationArgs,
  ): Promise<IPaginated<Product>> {
    const { page, limit } = pagination;
    const [items, total] = await this.productRepository.findAndCount({
      where: { sellerId },
      // El id desempata para que paginar no repita ni omita productos.
      order: { createdAt: 'DESC', id: 'ASC' },
      skip: pagination.skip,
      take: limit,
    });
    return { items, total, page, limit };
  }

  /**
   * Alterna el favorito del usuario y devuelve el producto. Primero intenta
   * borrar la fila (product_favorites) y, si no había, la inserta con
   * ON CONFLICT DO NOTHING: dos peticiones simultáneas no duplican ni fallan.
   * Los favoritos son por usuario, así que no tocan la caché del catálogo.
   */
  async toggleFavorite(productId: string, userId: string): Promise<Product> {
    const product = await this.getPublished(productId);
    const manager = this.productRepository.manager;

    const removed = await manager
      .createQueryBuilder()
      .delete()
      .from('product_favorites')
      .where('"productId" = :productId AND "userId" = :userId', {
        productId,
        userId,
      })
      .execute();

    if (!removed.affected) {
      await manager
        .createQueryBuilder()
        .insert()
        .into('product_favorites', ['productId', 'userId'])
        .values({ productId, userId })
        .orIgnore()
        .execute();
    }
    return product;
  }

  /**
   * Mis favoritos, del producto publicado más reciente al más antiguo. Los retirados (REMOVED) no se listan, pero su fila
   * de favorito se conserva.
   */
  async findFavorites(
    userId: string,
    pagination: PaginationArgs,
  ): Promise<IPaginated<Product>> {
    const { page, limit } = pagination;
    const [items, total] = await this.productRepository
      .createQueryBuilder('product')
      .innerJoin('product.favoritedBy', 'fan', 'fan.id = :userId', { userId })
      .where('product.status != :removed', { removed: ProductStatus.REMOVED })
      .orderBy('product.createdAt', 'DESC')
      .addOrderBy('product.id', 'ASC')
      .skip(pagination.skip)
      .take(limit)
      .getManyAndCount();
    return { items, total, page, limit };
  }

  /**
   * Productos que un usuario tiene disponibles hoy, del más reciente al más
   * antiguo. Alimenta `User.products` y `PublicUser.products`.
   */
  async findAvailableBySeller(
    sellerId: string,
    pagination: PaginationArgs,
  ): Promise<IPaginated<Product>> {
    const { page, limit } = pagination;
    const [items, total] = await this.productRepository.findAndCount({
      where: { sellerId, status: ProductStatus.AVAILABLE },
      order: { createdAt: 'DESC', id: 'ASC' },
      skip: pagination.skip,
      take: limit,
    });
    return { items, total, page, limit };
  }

  /** Uso interno: devuelve la entidad aunque esté SOLD o REMOVED. */
  async findById(id: string): Promise<Product> {
    const product = await this.productRepository.findOneBy({ id });
    if (!product) {
      throw new NotFoundException(`Product with id ${id} not found`);
    }
    return product;
  }

  /** Productos disponibles dentro de un radio, del más cercano al más lejano. */
  findNearby(
    location: GeoPoint,
    radiusKm: number = DEFAULT_RADIUS_KM,
    limit = 50,
  ): Promise<Product[]> {
    return this.productRepository
      .createQueryBuilder('product')
      .where('product.status = :status', { status: ProductStatus.AVAILABLE })
      .andWhere(`ST_DWithin(product.location, ${POINT_SQL}, :meters)`, {
        lng: location.lng,
        lat: location.lat,
        meters: radiusKm * 1000,
      })
      .orderBy(`ST_Distance(product.location, ${POINT_SQL})`, 'ASC')
      .limit(limit)
      .getMany();
  }

  // ───────────────────────── Escritura ─────────────────────────

  /**
   * Publica un producto. Los campos se copian uno a uno, de modo que nada ajeno
   * al contrato (id, status, viewsCount) llegue a la entidad. El vendedor es el
   * usuario autenticado, nunca un dato del cliente.
   */
  async create(sellerId: string, input: CreateProductInput): Promise<Product> {
    const product = this.productRepository.create({
      title: input.title,
      description: input.description,
      photoUrl: input.photoUrl ?? null,
      category: input.category,
      condition: input.condition,
      neighborhoodId: input.neighborhoodId,
      price: input.price ?? 0,
      acceptsBarter: input.acceptsBarter ?? false,
      estimatedWeightKg: input.estimatedWeightKg ?? null,
      sellerId,
      status: ProductStatus.AVAILABLE,
      location: toGeoJson(input.location),
    });

    let saved: Product;
    try {
      saved = await this.productRepository.save(product);
    } catch (error) {
      this.logger.error(
        `No se pudo publicar el producto del vendedor ${sellerId}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'No se pudo publicar el producto. Inténtalo de nuevo más tarde.',
      );
    }

    this.invalidateFeedCache(saved.neighborhoodId);
    return saved;
  }

  /**
   * Edita un producto. Pueden hacerlo su dueño, un ADMIN o un MODERATOR
   * (FORBIDDEN para los demás). Solo se edita lo que está AVAILABLE; si está
   * reservado o vendido responde CONFLICT.
   */
  async update(
    id: string,
    user: User,
    input: UpdateProductInput,
  ): Promise<Product> {
    const product = await this.getPublished(id);
    this.assertCanModify(product, user);

    if (product.status !== ProductStatus.AVAILABLE) {
      throw new ConflictException(
        `No se puede editar un producto en estado ${product.status}`,
      );
    }

    // Los campos que no se enviaron (undefined) no se tocan. `null` solo vale
    // en las columnas anulables: en las demás llegaría a la base y fallaría
    // con un 500, así que se rechaza aquí con un 400 que nombra el campo.
    const patch: Record<string, unknown> = {};
    for (const field of EDITABLE_FIELDS) {
      const value: unknown = input[field];
      if (value === undefined) continue;
      if (value === null && !NULLABLE_FIELDS.has(field)) {
        throw this.nullFieldError(field);
      }
      patch[field] = value;
    }
    if (input.location === null) throw this.nullFieldError('location');

    const previousNeighborhood = product.neighborhoodId;
    Object.assign(product, patch);
    if (input.location) product.location = toGeoJson(input.location);

    const saved = await this.productRepository.save(product);

    this.invalidateFeedCache(previousNeighborhood);
    if (saved.neighborhoodId !== previousNeighborhood) {
      this.invalidateFeedCache(saved.neighborhoodId);
    }
    return saved;
  }

  /**
   * Retira un producto (borrado lógico: queda con status REMOVED y se conservan
   * sus transacciones, reseñas y favoritos). Pueden hacerlo su dueño, un ADMIN o
   * un MODERATOR.
   *
   * Solo se retira lo que está AVAILABLE. Un producto reservado tiene una
   * transacción activa (PENDING o AGREED_POINT) y responde CONFLICT: primero hay
   * que cancelarla. El UPDATE es condicional (WHERE status = 'AVAILABLE'), así
   * que si un comprador lo reserva al mismo tiempo gana la reserva y el retiro
   * responde CONFLICT.
   */
  async remove(id: string, user: User): Promise<void> {
    const product = await this.getPublished(id);
    this.assertCanModify(product, user);

    if (product.status !== ProductStatus.AVAILABLE) {
      throw new ConflictException(this.removeConflictMessage(product.status));
    }

    const result = await this.productRepository.update(
      { id, status: ProductStatus.AVAILABLE },
      { status: ProductStatus.REMOVED },
    );
    if (!result.affected) {
      const current = await this.productRepository.findOneBy({ id });
      throw new ConflictException(
        this.removeConflictMessage(current?.status ?? ProductStatus.REMOVED),
      );
    }

    this.invalidateFeedCache(product.neighborhoodId);
  }

  // ───────────────────────── Caché del catálogo ─────────────────────────

  /** Clave: feed:<barrio|all>:<resto de filtros normalizados>. */
  buildFeedCacheKey(args: ProductsArgs): string {
    const filters = {
      search: args.search?.toLowerCase() || null,
      category: args.category?.toLowerCase() || null,
      condition: args.condition ?? null,
      minPrice: args.minPrice ?? null,
      maxPrice: args.maxPrice ?? null,
      near: args.near ? [args.near.lat, args.near.lng, args.near.radius] : null,
      sort: args.sort,
      page: args.page,
      limit: args.limit,
    };
    return `feed:${args.neighborhoodId || 'all'}:${JSON.stringify(filters)}`;
  }

  /**
   * Borra las entradas del barrio y las de consultas sin barrio ("all"), porque
   * estas también pueden contener productos de ese barrio.
   */
  invalidateFeedCache(neighborhoodId: string): void {
    for (const key of this.feedCache.keys()) {
      if (
        key.startsWith(`feed:${neighborhoodId}:`) ||
        key.startsWith('feed:all:')
      ) {
        this.feedCache.delete(key);
      }
    }
  }

  private storeInCache(key: string, value: IPaginated<CatalogProduct>): void {
    if (this.feedCacheTtlMs <= 0) return;
    if (this.feedCache.size >= MAX_CACHE_ENTRIES) {
      const oldest = this.feedCache.keys().next().value;
      if (oldest !== undefined) this.feedCache.delete(oldest);
    }
    this.feedCache.set(key, {
      value,
      expiresAt: Date.now() + this.feedCacheTtlMs,
    });
  }

  // ───────────────────────── Permisos y errores ─────────────────────────

  /** 404 si el producto no existe o ya fue retirado. */
  private async getPublished(id: string): Promise<Product> {
    const product = await this.productRepository.findOneBy({ id });
    if (!product || product.status === ProductStatus.REMOVED) {
      throw new NotFoundException(`Product with id ${id} not found`);
    }
    return product;
  }

  /** Solo el dueño, un ADMIN o un MODERATOR pueden modificar el producto. */
  private assertCanModify(product: Product, user: User): void {
    const isStaff =
      user.role.includes(ValidRoles.ADMIN) ||
      user.role.includes(ValidRoles.MODERATOR);

    if (product.sellerId !== user.id && !isStaff) {
      throw new ForbiddenException(
        'Solo el vendedor, un ADMIN o un MODERATOR pueden modificar este producto',
      );
    }
  }

  private nullFieldError(field: string): BadRequestException {
    return new BadRequestException({
      message: 'Los datos de entrada no son válidos',
      fields: [{ field, messages: [`${field} no puede ser null`] }],
    });
  }

  private removeConflictMessage(status: ProductStatus): string {
    return status === ProductStatus.RESERVED
      ? 'No se puede retirar un producto reservado: primero cancela la transacción activa'
      : `No se puede retirar un producto en estado ${status}`;
  }

  // ───────────────────────── Orden ─────────────────────────

  private applySort(qb: SelectQueryBuilder<Product>, sort: ProductSort): void {
    switch (sort) {
      case ProductSort.PRICE_ASC:
        qb.orderBy('product.price', 'ASC');
        break;
      case ProductSort.PRICE_DESC:
        qb.orderBy('product.price', 'DESC');
        break;
      case ProductSort.POPULAR:
        qb.orderBy('product.viewsCount', 'DESC');
        break;
      case ProductSort.DISTANCE:
        qb.orderBy('distance', 'ASC');
        break;
      default:
        qb.orderBy('product.createdAt', 'DESC');
    }
    // Desempate estable para paginar.
    qb.addOrderBy('product.id', 'ASC');
  }
}
