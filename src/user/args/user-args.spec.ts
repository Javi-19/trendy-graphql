import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { IdArgs } from '../../common/args/id.args';
import { PaginationArgs } from '../../common/args/pagination.args';
import { ValidRoles } from '../enums/valid-roles.enum';
import { VerificationStatus } from '../enums/verification-status';
import { AdminUsersArgs } from './admin-users.args';
import { ChangeUserRolesArgs } from './change-user-roles.args';
import { SetUserActiveArgs } from './set-user-active.args';
import { UpdateUserArgs } from './update-user.args';
import { UsersArgs } from './users.args';

const ID = '33333333-3333-4333-8333-333333333333';

async function failingFields<T extends object>(
  type: new () => T,
  plain: object,
): Promise<string[]> {
  const errors = await validate(plainToInstance(type, plain));
  return errors.map(({ property }) => property).sort();
}

describe('IdArgs', () => {
  it('acepta un UUID y rechaza lo demás', async () => {
    expect(await failingFields(IdArgs, { id: ID })).toEqual([]);
    expect(await failingFields(IdArgs, { id: '123' })).toEqual(['id']);
    expect(await failingFields(IdArgs, {})).toEqual(['id']);
  });
});

describe('PaginationArgs', () => {
  it('usa la página 1 y 20 por página, y calcula skip', () => {
    const args = plainToInstance(PaginationArgs, {});
    expect(args).toMatchObject({ page: 1, limit: 20, skip: 0 });
    expect(plainToInstance(PaginationArgs, { page: 3, limit: 10 }).skip).toBe(
      20,
    );
  });

  it.each([
    [{ page: 0 }, 'page'],
    [{ limit: 0 }, 'limit'],
    [{ limit: 101 }, 'limit'],
    [{ page: 1.5 }, 'page'],
  ])('rechaza %j', async (plain, field) => {
    expect(await failingFields(PaginationArgs, plain)).toEqual([field]);
  });

  it('acepta el límite máximo de 100', async () => {
    expect(await failingFields(PaginationArgs, { limit: 100 })).toEqual([]);
  });
});

describe('UsersArgs y AdminUsersArgs', () => {
  it('recortan el texto de búsqueda y lo limitan a 100 caracteres', async () => {
    expect(plainToInstance(UsersArgs, { search: '  ana  ' }).search).toBe(
      'ana',
    );
    expect(await failingFields(UsersArgs, { search: 'x'.repeat(101) })).toEqual(
      ['search'],
    );
    expect(
      await failingFields(AdminUsersArgs, { search: 'x'.repeat(101) }),
    ).toEqual(['search']);
  });

  it('AdminUsersArgs valida rol, estado y verificación', async () => {
    expect(
      await failingFields(AdminUsersArgs, {
        role: ValidRoles.USER,
        isActive: false,
        verificationStatus: VerificationStatus.VERIFIED,
      }),
    ).toEqual([]);
    expect(
      await failingFields(AdminUsersArgs, { role: 'X', isActive: 'no' }),
    ).toEqual(['isActive', 'role']);
  });
});

describe('ChangeUserRolesArgs y SetUserActiveArgs', () => {
  it('piden un UUID y roles sin repetir', async () => {
    expect(
      await failingFields(ChangeUserRolesArgs, { id: ID, roles: ['USER'] }),
    ).toEqual([]);
    expect(
      await failingFields(ChangeUserRolesArgs, { id: 'x', roles: [] }),
    ).toEqual(['id', 'roles']);
    expect(
      await failingFields(ChangeUserRolesArgs, {
        id: ID,
        roles: ['USER', 'USER'],
      }),
    ).toEqual(['roles']);
  });

  it('SetUserActiveArgs exige un booleano', async () => {
    expect(
      await failingFields(SetUserActiveArgs, { id: ID, isActive: true }),
    ).toEqual([]);
    expect(
      await failingFields(SetUserActiveArgs, { id: ID, isActive: 'si' }),
    ).toEqual(['isActive']);
  });
});

describe('UpdateUserArgs', () => {
  it('valida el input anidado junto con el id', async () => {
    expect(
      await failingFields(UpdateUserArgs, { id: ID, input: { info: 'hola' } }),
    ).toEqual([]);
    expect(
      await failingFields(UpdateUserArgs, {
        id: ID,
        input: { email: 'no-es-correo' },
      }),
    ).toEqual(['input']);
  });
});
