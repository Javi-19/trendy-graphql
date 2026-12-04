import { NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { AdminUsersArgs } from './args/admin-users.args';
import { AdminUserResolver } from './admin-user.resolver';
import { User } from './entities/user.entity';
import { ValidRoles } from './enums/valid-roles.enum';
import { VerificationStatus } from './enums/verification-status';
import { UserService } from './user.service';

describe('AdminUserResolver', () => {
  const userService = {
    findAll: jest.fn(),
    findOneAdmin: jest.fn(),
    createByAdmin: jest.fn(),
    adminUpdate: jest.fn(),
    changeRoles: jest.fn(),
    setActiveStatus: jest.fn(),
    remove: jest.fn(),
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

  it('updateUser edita la cuenta indicada', () => {
    const input = { fullName: 'Nuevo Nombre', email: 'nuevo@example.com' };
    void resolver.updateUser({ id: 'user-2', input });
    expect(userService.adminUpdate).toHaveBeenCalledWith('user-2', input);
  });

  it('changeUserRoles pasa el ADMIN actual para que no se quite su rol', () => {
    const admin = { id: 'admin-1' } as User;
    void resolver.changeUserRoles(admin, {
      id: 'user-2',
      roles: [ValidRoles.MODERATOR],
    });
    expect(userService.changeRoles).toHaveBeenCalledWith(admin, 'user-2', [
      ValidRoles.MODERATOR,
    ]);
  });

  it('setUserActive pasa el ADMIN actual, el id y el estado', () => {
    const admin = { id: 'admin-1' } as User;
    void resolver.setUserActive(admin, { id: 'user-2', isActive: false });
    expect(userService.setActiveStatus).toHaveBeenCalledWith(
      admin,
      'user-2',
      false,
    );
  });

  it('deleteUser hace el borrado lógico y devuelve true', async () => {
    const admin = { id: 'admin-1' } as User;
    userService.remove.mockResolvedValue({ id: 'user-2', isActive: false });
    await expect(resolver.deleteUser(admin, { id: 'user-2' })).resolves.toBe(
      true,
    );
    expect(userService.remove).toHaveBeenCalledWith(admin, 'user-2');
  });

  it('deleteUser propaga NOT_FOUND del servicio', async () => {
    userService.remove.mockRejectedValue(new NotFoundException());
    await expect(
      resolver.deleteUser({ id: 'admin-1' } as User, { id: 'x' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each([
    'createUser',
    'updateUser',
    'changeUserRoles',
    'setUserActive',
    'deleteUser',
  ] as const)('%s exige ADMIN', (method) => {
    expect(
      reflector.get<ValidRoles[]>(
        ROLES_KEY,
        AdminUserResolver.prototype[method],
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
