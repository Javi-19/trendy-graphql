import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { PaginationArgs } from '../common/args/pagination.args';
import { IPaginated } from '../common/types/paginated.type';
import { DEFAULT_RADIUS_KM, ProductsArgs } from './args/products.args';
import { Product } from './entities/product.entity';
import { ProductSort } from './enums/product-sort.enum';
import { ProductStatus } from './enums/product-status.enum';
import { GeoPoint } from './interfaces/geo.interface';

/** Producto del catálogo; `distanceKm` solo existe si se buscó con `near`. */
export type CatalogProduct = Product & { distanceKm?: number };

/** Segundos que se guarda el catálogo en memoria si no hay variable de entorno. */
const DEFAULT_FEED_CACHE_TTL_SECONDS = 30;
const MAX_CACHE_ENTRIES = 500;
/** Punto PostGIS construido con los parámetros :lng y :lat. */
const POINT_SQL = 'ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography';

interface CacheEntry {
  expiresAt: number;
  value: IPaginated<CatalogProduct>;
}

/** Consultas del catálogo de productos y caché del feed. */
@Injectable()
export class ProductService {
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
