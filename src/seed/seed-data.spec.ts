import { ValidRoles } from '../user/enums/valid-roles.enum';
import { seedUsers } from './seed-data';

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
});
