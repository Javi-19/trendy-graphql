import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { AdminUsersArgs } from './args/admin-users.args';
import { AdminUserResolver } from './admin-user.resolver';
import { ValidRoles } from './enums/valid-roles.enum';
import { VerificationStatus } from './enums/verification-status';
import { UserService } from './user.service';

describe('AdminUserResolver', () => {
  const userService = {
    findAll: jest.fn(),
    findOneAdmin: jest.fn(),
    createByAdmin: jest.fn(),
  };
  const resolver = new AdminUserResolver(userService as unknown as UserService);
  const reflector = new Reflector();

  beforeEach(() => jest.clearAllMocks());

  it('adminUsers pasa los filtros al servicio (búsqueda en correo y nombre)', () => {
    const args = Object.assign(new AdminUsersArgs(), {
      role: ValidRoles.MODERATOR,
      isActive: false,
      verificationStatus: VerificationStatus.PENDING,
      search: 'ana',
    });
    void resolver.adminUsers(args);
    expect(userService.findAll).toHaveBeenCalledWith(args);
  });

  it('adminUser busca cualquier cuenta por id', () => {
    void resolver.adminUser({ id: 'user-2' });
    expect(userService.findOneAdmin).toHaveBeenCalledWith('user-2');
  });

  it('createUser delega la creación en el servicio', () => {
    const input = {
      email: 'mod@example.com',
      password: 'Password1',
      fullName: 'Nuevo Moderador',
      roles: [ValidRoles.MODERATOR],
    };
    void resolver.createUser(input);
    expect(userService.createByAdmin).toHaveBeenCalledWith(input);
  });

  it('createUser exige ADMIN', () => {
    expect(
      reflector.get<ValidRoles[]>(
        ROLES_KEY,
        AdminUserResolver.prototype.createUser,
      ),
    ).toEqual([ValidRoles.ADMIN]);
  });

  it.each(['adminUsers', 'adminUser'] as const)(
    '%s exige ADMIN o MODERATOR',
    (method) => {
      expect(
        reflector.get<ValidRoles[]>(
          ROLES_KEY,
          AdminUserResolver.prototype[method],
        ),
      ).toEqual([ValidRoles.ADMIN, ValidRoles.MODERATOR]);
    },
  );
});
