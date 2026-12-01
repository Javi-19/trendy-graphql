import { EntityManager } from 'typeorm';
import { Product } from '../product/entities/product.entity';
import { toGeoJson } from '../product/interfaces/geo.interface';
import { seedProducts } from './seed-data';

/**
 * Crea o actualiza los productos de prueba. Es idempotente: el seed corre en
 * cada arranque del despliegue, así que un producto que ya existe conserva su
 * estado (reservado, vendido, retirado) y sus visitas. Si no, volvería a quedar
 * disponible un producto con una transacción en curso.
 */
export async function seedProductCatalog(
  manager: EntityManager,
): Promise<void> {
  const repository = manager.getRepository(Product);

  for (const { location, ...seedProduct } of seedProducts) {
    const existing = await repository.findOne({
      where: { id: seedProduct.id },
      select: { id: true, status: true, viewsCount: true },
    });

    await repository.save(
      repository.create({
        ...seedProduct,
        status: existing?.status ?? seedProduct.status,
        location: toGeoJson(location),
        viewsCount: existing?.viewsCount ?? 0,
      }),
    );
  }
}
