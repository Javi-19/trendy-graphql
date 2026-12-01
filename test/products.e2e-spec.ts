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

const op = (name: string) => loadOperation('productos.graphql', name);

const newProduct = (title: string) => ({
  title,
  description: 'Producto creado por una prueba E2E',
  price: 120000,
  category: 'Deportes',
  condition: 'USED',
  location: { lat: 3.4516, lng: -76.532 },
  neighborhoodId: 'ciudad-jardin',
});

describe('Productos (E2E)', () => {
  let app: NestExpressApplication;
  let owner: TestUser;
  let stranger: TestUser;
  let admin: TestUser;

  const create = async (title: string, token = owner.token) => {
    const res = await gql(
      app,
      op('CreateProduct'),
      { input: newProduct(title) },
      token,
    );
    expect(res.errors).toBeUndefined();
    return res.data!.createProduct as { id: string };
  };

  beforeAll(async () => {
    app = await createTestApp();
    owner = await registerUser(app, 'owner', 'Dueña Prueba');
    stranger = await registerUser(app, 'stranger', 'Otro Usuario');
    admin = await registerUser(app, 'padmin', 'Admin Productos');
    await grantRoles(app, admin.id, [ValidRoles.ADMIN]);
  });

  afterAll(async () => {
    await cleanupTestUsers(app);
    await app.close();
  });

  it('el dueño crea, ve, edita y retira su producto', async () => {
    const created = await gql(
      app,
      op('CreateProduct'),
      { input: newProduct('E2E Bicicleta') },
      owner.token,
    );
    expect(created.errors).toBeUndefined();
    const product = created.data!.createProduct;
    expect(product).toMatchObject({
      title: 'E2E Bicicleta',
      status: 'AVAILABLE',
      isFavorite: false,
      favoritesCount: 0,
      seller: { id: owner.id, fullName: 'Dueña Prueba' },
    });

    const seen = await gql(
      app,
      op('Product'),
      { id: product.id },
      stranger.token,
    );
    expect(seen.data!.product.id).toBe(product.id);

    const updated = await gql(
      app,
      op('UpdateProduct'),
      { id: product.id, input: { price: 99000 } },
      owner.token,
    );
    expect(updated.data!.updateProduct.price).toBe(99000);

    const mine = await gql(app, op('MyProducts'), {}, owner.token);
    expect(
      mine.data!.myProducts.items.map((p: { id: string }) => p.id),
    ).toContain(product.id);

    const removed = await gql(
      app,
      op('DeleteProduct'),
      { id: product.id },
      owner.token,
    );
    expect(removed.data!.deleteProduct).toBe(true);
    const gone = await gql(app, op('Product'), { id: product.id }, owner.token);
    expect(errorCode(gone)).toBe('NOT_FOUND');
  });

  it('editar o eliminar el producto de otro da FORBIDDEN', async () => {
    const { id } = await create('E2E Ajeno');

    const edit = await gql(
      app,
      op('UpdateProduct'),
      { id, input: { price: 1 } },
      stranger.token,
    );
    const remove = await gql(app, op('DeleteProduct'), { id }, stranger.token);

    expect(errorCode(edit)).toBe('FORBIDDEN');
    expect(errorCode(remove)).toBe('FORBIDDEN');
  });

  it('el ADMIN edita y elimina cualquier producto', async () => {
    const { id } = await create('E2E Gestionado');

    const edit = await gql(
      app,
      op('UpdateProduct'),
      { id, input: { title: 'E2E Editado por admin' } },
      admin.token,
    );
    const remove = await gql(app, op('DeleteProduct'), { id }, admin.token);

    expect(edit.data!.updateProduct.title).toBe('E2E Editado por admin');
    expect(remove.data!.deleteProduct).toBe(true);
  });

  it('un input inválido da BAD_USER_INPUT con el campo', async () => {
    const res = await gql(
      app,
      op('CreateProduct'),
      { input: { ...newProduct('ok título'), price: -5, title: 'x' } },
      owner.token,
    );

    expect(errorCode(res)).toBe('BAD_USER_INPUT');
    const fields = res.errors![0].extensions!.fields!.map((f) => f.field);
    expect(fields).toEqual(expect.arrayContaining(['price', 'title']));
  });

  it('sin token no se puede ver el catálogo (UNAUTHENTICATED)', async () => {
    expect(errorCode(await gql(app, op('Products')))).toBe('UNAUTHENTICATED');
  });

  it('el catálogo encuentra el producto y trae su vendedor', async () => {
    const { id } = await create('E2E Catálogo único');

    const res = await gql(
      app,
      op('Products'),
      { search: 'Catálogo único' },
      stranger.token,
    );

    expect(res.data!.products.items).toEqual([
      expect.objectContaining({
        id,
        seller: expect.objectContaining({ id: owner.id }),
      }),
    ]);
  });

  it('toggleFavorite marca y desmarca, y myFavorites lo refleja por usuario', async () => {
    const { id } = await create('E2E Favorito');

    const on = await gql(
      app,
      op('ToggleFavorite'),
      { productId: id },
      stranger.token,
    );
    expect(on.data!.toggleFavorite).toMatchObject({
      isFavorite: true,
      favoritesCount: 1,
    });

    const list = await gql(app, op('MyFavorites'), {}, stranger.token);
    expect(
      list.data!.myFavorites.items.map((p: { id: string }) => p.id),
    ).toEqual([id]);

    const seenByOwner = await gql(app, op('Product'), { id }, owner.token);
    expect(seenByOwner.data!.product).toMatchObject({
      isFavorite: false,
      favoritesCount: 1,
    });

    const off = await gql(
      app,
      op('ToggleFavorite'),
      { productId: id },
      stranger.token,
    );
    expect(off.data!.toggleFavorite).toMatchObject({
      isFavorite: false,
      favoritesCount: 0,
    });
    const empty = await gql(app, op('MyFavorites'), {}, stranger.token);
    expect(empty.data!.myFavorites.total).toBe(0);
  });
});
