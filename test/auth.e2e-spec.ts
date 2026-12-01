import { NestExpressApplication } from '@nestjs/platform-express';
import {
  cleanupTestUsers,
  createTestApp,
  errorCode,
  gql,
  loadOperation,
  registerUser,
  uniqueEmail,
} from './utils/gql';

describe('Autenticación (E2E)', () => {
  let app: NestExpressApplication;
  const register = loadOperation('auth.graphql', 'Register');
  const login = loadOperation('auth.graphql', 'Login');
  const logout = loadOperation('auth.graphql', 'Logout');
  const me = loadOperation('usuarios.graphql', 'Me');

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await cleanupTestUsers(app);
    await app.close();
  });

  it('register crea una cuenta USER y devuelve su token', async () => {
    const email = uniqueEmail('auth');

    const res = await gql(app, register, {
      input: { email, fullName: 'Ana Prueba', password: 'Trendy123' },
    });

    expect(res.errors).toBeUndefined();
    expect(res.data!.register.token).toEqual(expect.any(String));
    expect(res.data!.register.user).toMatchObject({
      email,
      fullName: 'Ana Prueba',
    });
  });

  it('register con un correo repetido da CONFLICT', async () => {
    const user = await registerUser(app, 'dup');

    const res = await gql(app, register, {
      input: { email: user.email, fullName: 'Otra', password: 'Trendy123' },
    });

    expect(errorCode(res)).toBe('CONFLICT');
  });

  it('register con datos inválidos da BAD_USER_INPUT con los campos', async () => {
    const res = await gql(app, register, {
      input: { email: 'no-es-correo', fullName: 'A', password: 'x' },
    });

    expect(errorCode(res)).toBe('BAD_USER_INPUT');
    const fields = res.errors![0].extensions!.fields!.map((f) => f.field);
    expect(fields).toEqual(
      expect.arrayContaining(['email', 'fullName', 'password']),
    );
  });

  it('login devuelve un token que sirve para me', async () => {
    const user = await registerUser(app, 'login');

    const res = await gql(app, login, {
      input: { email: user.email, password: 'Trendy123' },
    });
    const profile = await gql(app, me, {}, res.data!.login.token);

    expect(profile.data!.me).toMatchObject({ id: user.id, email: user.email });
  });

  it('login con contraseña incorrecta da UNAUTHENTICATED', async () => {
    const user = await registerUser(app, 'bad');

    const res = await gql(app, login, {
      input: { email: user.email, password: 'Incorrecta1' },
    });

    expect(errorCode(res)).toBe('UNAUTHENTICATED');
  });

  it('me sin token da UNAUTHENTICATED', async () => {
    expect(errorCode(await gql(app, me))).toBe('UNAUTHENTICATED');
  });

  it('logout invalida el token usado', async () => {
    const user = await registerUser(app, 'logout');
    expect((await gql(app, me, {}, user.token)).errors).toBeUndefined();

    const out = await gql(app, logout, {}, user.token);
    const after = await gql(app, me, {}, user.token);

    expect(out.data!.logout).toBe(true);
    expect(errorCode(after)).toBe('UNAUTHENTICATED');
  });
});
