import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ValidRoles } from '../enums/valid-roles.enum';
import { AdminUpdateUserInput } from './admin-update-user.input';
import { ChangeEmailInput } from './change-email.input';
import { ChangePasswordInput } from './change-password.input';
import { CreateUserInput } from './create-user.input';
import { UpdateMeInput } from './update-me.input';

type Constructor<T> = new () => T;

/** Instancia el input como lo hace Nest y devuelve los campos con error. */
async function failingFields<T extends object>(
  type: Constructor<T>,
  plain: object,
): Promise<string[]> {
  const errors = await validate(plainToInstance(type, plain));
  return errors.map(({ property }) => property).sort();
}

describe('CreateUserInput', () => {
  const valid = {
    email: ' Nueva@Trendy.Local ',
    fullName: '  Nueva Cuenta ',
    password: 'Trendy123',
    roles: [ValidRoles.USER, ValidRoles.MODERATOR],
  };

  it('acepta una cuenta válida y normaliza el correo y el nombre', async () => {
    const input = plainToInstance(CreateUserInput, valid);
    expect(await validate(input)).toHaveLength(0);
    expect(input.email).toBe('nueva@trendy.local');
    expect(input.fullName).toBe('Nueva Cuenta');
  });

  it.each([
    ['sin roles', { roles: [] }],
    ['con roles repetidos', { roles: [ValidRoles.USER, ValidRoles.USER] }],
    ['con un rol que no existe', { roles: ['SUPERUSER'] }],
  ])('rechaza la cuenta %s', async (_name, change) => {
    expect(
      await failingFields(CreateUserInput, { ...valid, ...change }),
    ).toEqual(['roles']);
  });

  it('conserva las validaciones del registro', async () => {
    expect(
      await failingFields(CreateUserInput, {
        ...valid,
        email: 'no-es-correo',
        password: 'corta',
      }),
    ).toEqual(['email', 'password']);
  });
});

describe('UpdateMeInput', () => {
  it('todos los campos son opcionales', async () => {
    expect(await failingFields(UpdateMeInput, {})).toEqual([]);
  });

  it('acepta un avatar con objeto y color de la web', async () => {
    expect(
      await failingFields(UpdateMeInput, { avatar: 'bici:#FCBF49' }),
    ).toEqual([]);
  });

  it('rechaza un avatar con otro formato', async () => {
    expect(await failingFields(UpdateMeInput, { avatar: 'avatar-3' })).toEqual([
      'avatar',
    ]);
  });

  it('permite null para volver al avatar automático', async () => {
    expect(await failingFields(UpdateMeInput, { avatar: null })).toEqual([]);
  });

  it('el nombre puede omitirse pero no enviarse como null o muy corto', async () => {
    expect(await failingFields(UpdateMeInput, { fullName: null })).toEqual([
      'fullName',
    ]);
    expect(await failingFields(UpdateMeInput, { fullName: 'A' })).toEqual([
      'fullName',
    ]);
  });

  it('limita la presentación a 300 caracteres', async () => {
    expect(
      await failingFields(UpdateMeInput, { info: 'x'.repeat(301) }),
    ).toEqual(['info']);
  });
});

describe('AdminUpdateUserInput', () => {
  it('acepta un correo nuevo y lo normaliza', async () => {
    const input = plainToInstance(AdminUpdateUserInput, {
      email: 'NUEVO@Trendy.local',
    });
    expect(await validate(input)).toHaveLength(0);
    expect(input.email).toBe('nuevo@trendy.local');
  });

  it('rechaza un correo inválido o null', async () => {
    expect(
      await failingFields(AdminUpdateUserInput, { email: 'no-es-correo' }),
    ).toEqual(['email']);
    expect(await failingFields(AdminUpdateUserInput, { email: null })).toEqual([
      'email',
    ]);
  });

  it('no tiene el campo avatar', () => {
    expect('avatar' in plainToInstance(AdminUpdateUserInput, {})).toBe(false);
  });
});

describe('ChangeEmailInput y ChangePasswordInput', () => {
  it('piden la contraseña actual', async () => {
    expect(
      await failingFields(ChangeEmailInput, {
        currentPassword: '',
        newEmail: 'a@b.co',
      }),
    ).toEqual(['currentPassword']);
    expect(
      await failingFields(ChangePasswordInput, {
        currentPassword: '',
        newPassword: 'Trendy123',
      }),
    ).toEqual(['currentPassword']);
  });

  it('el correo nuevo debe ser válido', async () => {
    expect(
      await failingFields(ChangeEmailInput, {
        currentPassword: 'x',
        newEmail: 'nope',
      }),
    ).toEqual(['newEmail']);
  });

  it('la contraseña nueva tiene de 8 a 12 caracteres', async () => {
    for (const newPassword of ['corta', 'x'.repeat(13)]) {
      expect(
        await failingFields(ChangePasswordInput, {
          currentPassword: 'x',
          newPassword,
        }),
      ).toEqual(['newPassword']);
    }
    expect(
      await failingFields(ChangePasswordInput, {
        currentPassword: 'x',
        newPassword: 'Trendy1234',
      }),
    ).toEqual([]);
  });
});
