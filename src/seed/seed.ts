import dataSource from '../database/data-source';
import { seedProductCatalog } from './seed-products';
import { seedTransactionsAndReviews } from './seed-transactions';
import { seedUserAccounts } from './seed-users';

/** Carga los datos de prueba en una sola transacción. */
async function seed(): Promise<void> {
  await dataSource.initialize();

  try {
    // Los módulos siguientes agregan aquí sus datos, después de los usuarios.
    await dataSource.transaction(async (manager) => {
      await seedUserAccounts(manager);
      await seedProductCatalog(manager);
      await seedTransactionsAndReviews(manager);
    });
  } finally {
    await dataSource.destroy();
  }
}

seed()
  .then(() => {
    console.log('Seed data loaded successfully');
  })
  .catch((error: unknown) => {
    console.error('Seed failed', error);
    process.exitCode = 1;
  });
