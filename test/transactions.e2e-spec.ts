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
} from './utils/gql';

const tx = (name: string) => loadOperation('transacciones.graphql', name);
const rv = (name: string) => loadOperation('resenas.graphql', name);
const mod = (name: string) => loadOperation('moderacion.graphql', name);
const products = (name: string) => loadOperation('productos.graphql', name);

/** Fecha de mañana en ISO 8601, para el encuentro. */
const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString();

describe('Transacciones, reseñas y moderación (E2E)', () => {
  let app: NestExpressApplication;
  let seller: TestUser;
  let buyer: TestUser;
  let stranger: TestUser;
  let admin: TestUser;
  let moderator: TestUser;

  /** El vendedor publica un producto y devuelve su id. */
  const publish = async (title: string): Promise<string> => {
    const res = await gql(
      app,
      products('CreateProduct'),
      {
        input: {
          title,
          description: 'Producto de una prueba E2E del módulo 2',
          price: 50000,
          category: 'hogar',
          condition: 'USED',
          location: { lat: 3.4516, lng: -76.532 },
          neighborhoodId: 'e2e-modulo-2',
        },
      },
      seller.token,
    );
    expect(res.errors).toBeUndefined();
    return (res.data!.createProduct as { id: string }).id;
  };

  /** El comprador inicia una transacción sobre el producto. */
  const buy = async (productId: string): Promise<string> => {
    const res = await gql(
      app,
      tx('CreateTransaction'),
      { input: { productId, message: 'Hola, me interesa' } },
      buyer.token,
    );
    expect(res.errors).toBeUndefined();
    return (res.data!.createTransaction as { id: string }).id;
  };

  const productStatus = async (id: string): Promise<string> => {
    const res = await gql(app, products('Product'), { id }, seller.token);
    return (res.data!.product as { status: string }).status;
  };

  const sellerRating = async () => {
    const res = await gql(
      app,
      rv('UserReviews'),
      { id: seller.id },
      buyer.token,
    );
    const user = res.data!.user as {
      ratingAverage: number;
      reviewsCount: number;
    };
    return { average: user.ratingAverage, count: user.reviewsCount };
  };

  beforeAll(async () => {
    app = await createTestApp();
    seller = await registerUser(app, 'tseller', 'Vendedora E2E');
    buyer = await registerUser(app, 'tbuyer', 'Comprador E2E');
    stranger = await registerUser(app, 'tstranger', 'Tercero E2E');
    admin = await registerUser(app, 'tadmin', 'Admin E2E');
    moderator = await registerUser(app, 'tmod', 'Moderador E2E');
    await grantRoles(app, admin.id, [ValidRoles.ADMIN]);
    await grantRoles(app, moderator.id, [ValidRoles.MODERATOR]);
  });

  afterAll(async () => {
    await cleanupTestUsers(app);
    await app.close();
  });

  it('flujo completo: publicar → comprar → acordar → completar → reseñar', async () => {
    const productId = await publish('E2E Lámpara de escritorio');

    // El comprador crea la transacción y el producto queda reservado.
    const transactionId = await buy(productId);
    expect(await productStatus(productId)).toBe('RESERVED');

    // El vendedor confirma el punto y la fecha.
    const agreed = await gql(
      app,
      tx('ConfirmMeetingPoint'),
      {
        id: transactionId,
        input: { point: { lat: 3.45, lng: -76.53 }, meetingAt: tomorrow() },
      },
      seller.token,
    );
    expect(agreed.errors).toBeUndefined();
    expect(agreed.data!.confirmMeetingPoint).toMatchObject({
      status: 'AGREED_POINT',
      meetingPoint: { lat: 3.45, lng: -76.53 },
      proposedById: seller.id,
    });

    // El comprador completa el intercambio: el producto queda vendido.
    const completed = await gql(
      app,
      tx('UpdateTransactionStatus'),
      { id: transactionId, input: { status: 'COMPLETED' } },
      buyer.token,
    );
    expect(completed.data!.updateTransactionStatus).toMatchObject({
      status: 'COMPLETED',
      product: { id: productId },
      buyer: { id: buyer.id },
      seller: { id: seller.id },
    });
    expect(await productStatus(productId)).toBe('SOLD');

    // Completar dos veces es una transición inválida.
    const again = await gql(
      app,
      tx('UpdateTransactionStatus'),
      { id: transactionId, input: { status: 'COMPLETED' } },
      buyer.token,
    );
    expect(errorCode(again)).toBe('BAD_USER_INPUT');

    // El comprador reseña y el promedio del vendedor cambia.
    expect(await sellerRating()).toEqual({ average: 0, count: 0 });
    const review = await gql(
      app,
      rv('CreateReview'),
      { input: { transactionId, rating: 4, comment: 'Todo en orden' } },
      buyer.token,
    );
    expect(review.data!.createReview).toMatchObject({
      rating: 4,
      reviewer: { id: buyer.id },
      reviewed: { id: seller.id },
    });
    expect(await sellerRating()).toEqual({ average: 4, count: 1 });

    // No se puede reseñar dos veces la misma transacción.
    const duplicate = await gql(
      app,
      rv('CreateReview'),
      { input: { transactionId, rating: 5 } },
      buyer.token,
    );
    expect(errorCode(duplicate)).toBe('CONFLICT');

    // Editar y eliminar la reseña también recalculan el promedio.
    const reviewId = (review.data!.createReview as { id: string }).id;
    await gql(
      app,
      rv('UpdateReview'),
      { id: reviewId, input: { rating: 2 } },
      buyer.token,
    );
    expect(await sellerRating()).toEqual({ average: 2, count: 1 });
    const removed = await gql(
      app,
      rv('DeleteReview'),
      { id: reviewId },
      buyer.token,
    );
    expect(removed.data!.deleteReview).toBe(true);
    expect(await sellerRating()).toEqual({ average: 0, count: 0 });
  });

  it('una sola query trae el producto con sus transacciones, el comprador y las reseñas', async () => {
    const productId = await publish('E2E Mesa auxiliar');
    const transactionId = await buy(productId);
    await gql(
      app,
      tx('ConfirmMeetingPoint'),
      {
        id: transactionId,
        input: { point: { lat: 3.4, lng: -76.5 }, meetingAt: tomorrow() },
      },
      buyer.token,
    );
    await gql(
      app,
      tx('UpdateTransactionStatus'),
      { id: transactionId, input: { status: 'COMPLETED' } },
      seller.token,
    );
    await gql(
      app,
      rv('CreateReview'),
      { input: { transactionId, rating: 5 } },
      seller.token,
    );

    const res = await gql(
      app,
      tx('ProductWithTransactions'),
      { id: productId },
      seller.token,
    );

    expect(res.errors).toBeUndefined();
    expect(res.data!.product.transactions).toEqual([
      expect.objectContaining({
        id: transactionId,
        buyer: expect.objectContaining({ id: buyer.id }),
        reviews: [
          expect.objectContaining({
            rating: 5,
            reviewed: expect.objectContaining({ id: buyer.id }),
          }),
        ],
      }),
    ]);

    // Un tercero ve el producto, pero no sus transacciones.
    const asStranger = await gql(
      app,
      tx('ProductWithTransactions'),
      { id: productId },
      stranger.token,
    );
    expect(asStranger.data!.product.transactions).toEqual([]);
  });

  it('cancelar devuelve el producto al catálogo', async () => {
    const productId = await publish('E2E Silla plegable');
    const transactionId = await buy(productId);

    const cancelled = await gql(
      app,
      tx('UpdateTransactionStatus'),
      { id: transactionId, input: { status: 'CANCELLED' } },
      seller.token,
    );

    expect(cancelled.data!.updateTransactionStatus.status).toBe('CANCELLED');
    expect(await productStatus(productId)).toBe('AVAILABLE');
  });

  it('reglas de acceso y de negocio de las transacciones', async () => {
    const productId = await publish('E2E Ventilador');
    const transactionId = await buy(productId);

    // Un producto reservado no se puede volver a comprar.
    const twice = await gql(
      app,
      tx('CreateTransaction'),
      { input: { productId } },
      stranger.token,
    );
    expect(errorCode(twice)).toBe('CONFLICT');

    // Nadie compra su propio producto.
    const own = await gql(
      app,
      tx('CreateTransaction'),
      { input: { productId: await publish('E2E Propio') } },
      seller.token,
    );
    expect(errorCode(own)).toBe('FORBIDDEN');

    // Un tercero no ve ni modifica la transacción; el ADMIN sí la ve.
    const seen = await gql(
      app,
      tx('Transaction'),
      { id: transactionId },
      stranger.token,
    );
    expect(errorCode(seen)).toBe('FORBIDDEN');
    const asAdmin = await gql(
      app,
      tx('Transaction'),
      { id: transactionId },
      admin.token,
    );
    expect(asAdmin.data!.transaction.id).toBe(transactionId);

    // Solo el ADMIN usa la consulta administrativa.
    const adminList = await gql(
      app,
      tx('AdminTransactions'),
      { productId },
      admin.token,
    );
    expect(adminList.data!.adminTransactions.total).toBe(1);
    expect(
      errorCode(await gql(app, tx('AdminTransactions'), {}, buyer.token)),
    ).toBe('FORBIDDEN');

    // Mis transacciones filtradas por papel.
    const mine = await gql(
      app,
      tx('MyTransactions'),
      { role: 'SELLER', status: 'PENDING' },
      seller.token,
    );
    const ids = (mine.data!.myTransactions.items as { id: string }[]).map(
      (t) => t.id,
    );
    expect(ids).toContain(transactionId);

    // No se puede reseñar una transacción que no está completada.
    const early = await gql(
      app,
      rv('CreateReview'),
      { input: { transactionId, rating: 5 } },
      buyer.token,
    );
    expect(errorCode(early)).toBe('CONFLICT');
  });

  it('moderación: un MODERATOR resuelve la verificación; un USER no puede', async () => {
    const requested = await gql(
      app,
      mod('RequestVerification'),
      {},
      stranger.token,
    );
    expect(requested.data!.requestVerification.verificationStatus).toBe(
      'PENDING',
    );

    const forbidden = await gql(
      app,
      mod('PendingVerifications'),
      {},
      buyer.token,
    );
    expect(errorCode(forbidden)).toBe('FORBIDDEN');

    const pending = await gql(
      app,
      mod('PendingVerifications'),
      { limit: 100 },
      moderator.token,
    );
    expect(
      (pending.data!.pendingVerifications.items as { id: string }[]).map(
        (u) => u.id,
      ),
    ).toContain(stranger.id);

    const noReason = await gql(
      app,
      mod('ResolveVerification'),
      { userId: stranger.id, input: { approved: false } },
      moderator.token,
    );
    expect(errorCode(noReason)).toBe('BAD_USER_INPUT');
    expect(noReason.errors![0].extensions!.fields![0].field).toBe(
      'input.reason',
    );

    const approved = await gql(
      app,
      mod('ResolveVerification'),
      { userId: stranger.id, input: { approved: true } },
      moderator.token,
    );
    expect(approved.data!.resolveVerification.verificationStatus).toBe(
      'VERIFIED',
    );
  });
});
