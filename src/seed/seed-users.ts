import bcrypt from 'bcrypt';
import { EntityManager } from 'typeorm';
import { User } from '../user/entities/user.entity';
import { seedUsers } from './seed-data';

const BCRYPT_ROUNDS = 10;

/**
 * Crea o actualiza los usuarios de prueba. Es idempotente: el seed corre en
 * cada arranque del despliegue, así que conserva la contraseña existente y no
 * toca la calificación acumulada.
 */
export async function seedUserAccounts(manager: EntityManager): Promise<void> {
  const repository = manager.getRepository(User);

  for (const seedUser of seedUsers) {
    const existing = await repository.findOne({
      where: { id: seedUser.id },
      select: { id: true, password: true },
    });
    const password =
      existing?.password ??
      (await bcrypt.hash(seedUser.password, BCRYPT_ROUNDS));

    await repository.save(
      repository.create({
        ...seedUser,
        role: [...seedUser.role],
        password,
        isActive: true,
      }),
    );
  }
}
