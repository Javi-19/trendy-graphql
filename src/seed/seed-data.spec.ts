import { ValidRoles } from '../user/enums/valid-roles.enum';
import { seedProducts, seedUsers } from './seed-data';

const withRole = (role: ValidRoles) =>
  seedUsers.filter((user) =>
    (user.role as readonly ValidRoles[]).includes(role),
  );

describe('datos de prueba', () => {
  it('incluye un ADMIN, un MODERATOR y al menos dos USER', () => {
    expect(withRole(ValidRoles.ADMIN).length).toBeGreaterThanOrEqual(1);
    expect(withRole(ValidRoles.MODERATOR).length).toBeGreaterThanOrEqual(1);
    expect(withRole(ValidRoles.USER).length).toBeGreaterThanOrEqual(2);
  });

  it('no repite ids ni correos', () => {
    expect(new Set(seedUsers.map(({ id }) => id)).size).toBe(seedUsers.length);
    expect(new Set(seedUsers.map(({ email }) => email)).size).toBe(
      seedUsers.length,
    );
  });

  it('usa contraseñas que cumplen las reglas del registro', () => {
    expect(
      seedUsers.every(
        ({ password }) => password.length >= 8 && password.length <= 12,
      ),
    ).toBe(true);
  });

  describe('productos', () => {
    it('hay al menos 15, con fotos del catálogo y variedad de barrios', () => {
      expect(seedProducts.length).toBeGreaterThanOrEqual(15);
      expect(
        seedProducts.every((p) =>
          /^\/images\/products\/[a-z0-9-]+\.jpg$/.test(p.photoUrl),
        ),
      ).toBe(true);
      expect(
        new Set(seedProducts.map((p) => p.neighborhoodId)).size,
      ).toBeGreaterThanOrEqual(6);
    });

    it('incluye productos gratis y con trueque', () => {
      expect(seedProducts.some((p) => p.price === 0)).toBe(true);
      expect(seedProducts.some((p) => p.acceptsBarter)).toBe(true);
    });

    it('no repite ids y cada vendedor es un usuario del seed', () => {
      const userIds = new Set<string>(seedUsers.map(({ id }) => id));
      expect(new Set(seedProducts.map(({ id }) => id)).size).toBe(
        seedProducts.length,
      );
      expect(seedProducts.every((p) => userIds.has(p.sellerId))).toBe(true);
    });

    it('usa ubicaciones de Cali y datos que cumplen las validaciones', () => {
      for (const p of seedProducts) {
        expect(p.location.lat).toBeGreaterThan(3.2);
        expect(p.location.lat).toBeLessThan(3.6);
        expect(p.location.lng).toBeGreaterThan(-76.7);
        expect(p.location.lng).toBeLessThan(-76.4);
        expect(p.title.length).toBeGreaterThanOrEqual(3);
        expect(p.title.length).toBeLessThanOrEqual(80);
        expect(p.description.length).toBeLessThanOrEqual(1000);
        expect(p.price).toBeGreaterThanOrEqual(0);
      }
    });
  });
});
