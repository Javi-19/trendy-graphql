import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidRoles } from '../src/user/enums/valid-roles.enum';
import {
  cleanupTestUsers,
  createTestApp,
  errorCode,
  gql,
  grantRoles,
  loadOperation,
  registerUser,
  TestUser,
  uniqueEmail,
} from './utils/gql';

const op = (name: string) => loadOperation('usuarios.graphql', name);

describe('Usuarios (E2E)', () => {
  let app: NestExpressApplication;
  let user: TestUser;
  let admin: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
    user = await registerUser(app, 'user', 'Usuario Normal');
    admin = await registerUser(app, 'admin', 'Administrador');
    await grantRoles(app, admin.id, [ValidRoles.ADMIN]);
  });

  afterAll(async () => {
    await cleanupTestUsers(app);
    await app.close();
  });

  it('un USER lista usuarios y ve perfiles públicos sin correo', async () => {
    const list = await gql(
      app,
      op('Users'),
      { search: 'Administrador' },
      user.token,
    );
    expect(list.errors).toBeUndefined();
    expect(list.data!.users.items).toEqual([
      expect.objectContaining({ id: admin.id, fullName: 'Administrador' }),
    ]);
    expect(list.data!.users.items[0]).not.toHaveProperty('email');

    const one = await gql(app, op('User'), { id: admin.id }, user.token);
    expect(one.data!.user.id).toBe(admin.id);
  });

  it('un USER no puede ver las operaciones de administración', async () => {
    const res = await gql(app, op('AdminUsers'), {}, user.token);
    expect(errorCode(res)).toBe('FORBIDDEN');
  });

  it('un USER no puede crear usuarios (FORBIDDEN)', async () => {
    const res = await gql(
      app,
      op('CreateUser'),
      {
        input: {
          email: uniqueEmail('nope'),
          fullName: 'No Creada',
          password: 'Trendy123',
          roles: ['USER'],
        },
      },
      user.token,
    );
    expect(errorCode(res)).toBe('FORBIDDEN');
  });

  it('el ADMIN crea, edita y elimina una cuenta', async () => {
    const email = uniqueEmail('created');

    const created = await gql(
      app,
      op('CreateUser'),
      {
        input: {
          email,
          fullName: 'Cuenta Creada',
          password: 'Trendy123',
          roles: ['USER', 'MODERATOR'],
        },
      },
      admin.token,
    );
    expect(created.errors).toBeUndefined();
    const { id } = created.data!.createUser;
    expect(created.data!.createUser).toMatchObject({
      email,
      role: expect.arrayContaining(['USER', 'MODERATOR']),
      isActive: true,
    });

    const updated = await gql(
      app,
      op('UpdateUser'),
      { id, input: { fullName: 'Cuenta Editada' } },
      admin.token,
    );
    expect(updated.data!.updateUser.fullName).toBe('Cuenta Editada');

    const deleted = await gql(app, op('DeleteUser'), { id }, admin.token);
    expect(deleted.data!.deleteUser).toBe(true);

    const after = await gql(app, op('AdminUser'), { id }, admin.token);
    expect(after.data!.adminUser.isActive).toBe(false);
  });

  it('crear con un correo repetido da CONFLICT', async () => {
    const res = await gql(
      app,
      op('CreateUser'),
      {
        input: {
          email: user.email,
          fullName: 'Repetida',
          password: 'Trendy123',
          roles: ['USER'],
        },
      },
      admin.token,
    );
    expect(errorCode(res)).toBe('CONFLICT');
  });

  it('el ADMIN no puede quitarse su rol ni eliminarse', async () => {
    const roles = await gql(
      app,
      op('ChangeUserRoles'),
      { id: admin.id, roles: ['USER'] },
      admin.token,
    );
    const remove = await gql(
      app,
      op('DeleteUser'),
      { id: admin.id },
      admin.token,
    );

    expect(errorCode(roles)).toBe('FORBIDDEN');
    expect(errorCode(remove)).toBe('FORBIDDEN');
  });

  it('un USER actualiza su propio perfil', async () => {
    const res = await gql(
      app,
      op('UpdateMe'),
      { input: { info: 'Hola desde E2E', avatar: 'bici:#FCBF49' } },
      user.token,
    );
    expect(res.data!.updateMe).toMatchObject({
      info: 'Hola desde E2E',
      avatar: 'bici:#FCBF49',
    });
  });
});
