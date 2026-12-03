import { NestExpressApplication } from '@nestjs/platform-express';
import {
  cleanupTestUsers,
  createTestApp,
  errorCode,
  gql,
  GqlResponse,
  loadOperation,
  registerUser,
  TestUser,
} from './utils/gql';

const MISSING_ID = '00000000-0000-4000-8000-000000000000';

/** Stacktrace que Apollo agrega fuera de producción. */
const stacktraceOf = (res: GqlResponse): unknown =>
  (res.errors?.[0]?.extensions as { stacktrace?: unknown } | undefined)
    ?.stacktrace;

describe('Manejo de errores (E2E)', () => {
  let app: NestExpressApplication;
  let user: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
    user = await registerUser(app, 'errors', 'Usuario Errores');
  });

  afterAll(async () => {
    await cleanupTestUsers(app);
    await app.close();
  });

  it('UNAUTHENTICATED: operación protegida sin token', async () => {
    const res = await gql(app, loadOperation('usuarios.graphql', 'Me'));
    expect(errorCode(res)).toBe('UNAUTHENTICATED');
  });

  it('FORBIDDEN: un USER en una operación de ADMIN', async () => {
    const res = await gql(
      app,
      loadOperation('transacciones.graphql', 'AdminTransactions'),
      {},
      user.token,
    );
    expect(errorCode(res)).toBe('FORBIDDEN');
  });

  it('BAD_USER_INPUT: incluye el detalle por campo en extensions.fields', async () => {
    const res = await gql(
      app,
      loadOperation('resenas.graphql', 'CreateReview'),
      { input: { transactionId: 'no-es-uuid', rating: 6 } },
      user.token,
    );
    expect(errorCode(res)).toBe('BAD_USER_INPUT');
    expect(res.errors![0].extensions!.fields!.map((f) => f.field)).toEqual([
      'transactionId',
      'rating',
    ]);
  });

  it('NOT_FOUND: una transacción que no existe', async () => {
    const res = await gql(
      app,
      loadOperation('transacciones.graphql', 'Transaction'),
      { id: MISSING_ID },
      user.token,
    );
    expect(errorCode(res)).toBe('NOT_FOUND');
  });

  it('CONFLICT: registrar un correo que ya existe', async () => {
    const res = await gql(app, loadOperation('auth.graphql', 'Register'), {
      input: {
        email: user.email,
        fullName: 'Otra Persona',
        password: 'Trendy123',
      },
    });
    expect(errorCode(res)).toBe('CONFLICT');
  });

  it('fuera de producción el error trae el stacktrace (para depurar)', async () => {
    const res = await gql(
      app,
      loadOperation('transacciones.graphql', 'Transaction'),
      { id: MISSING_ID },
      user.token,
    );
    expect(stacktraceOf(res)).toBeDefined();
  });

  describe('con NODE_ENV=production', () => {
    const previous = process.env.NODE_ENV;
    beforeAll(() => {
      process.env.NODE_ENV = 'production';
    });
    afterAll(() => {
      process.env.NODE_ENV = previous;
    });

    it('no expone el stacktrace y conserva el código', async () => {
      const notFound = await gql(
        app,
        loadOperation('transacciones.graphql', 'Transaction'),
        { id: MISSING_ID },
        user.token,
      );
      const invalid = await gql(
        app,
        loadOperation('resenas.graphql', 'CreateReview'),
        { input: { transactionId: MISSING_ID, rating: 0 } },
        user.token,
      );

      expect(errorCode(notFound)).toBe('NOT_FOUND');
      expect(stacktraceOf(notFound)).toBeUndefined();
      expect(errorCode(invalid)).toBe('BAD_USER_INPUT');
      expect(stacktraceOf(invalid)).toBeUndefined();
    });
  });
});
