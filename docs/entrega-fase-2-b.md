# Nota de entrega: fase 2 (B) para C

## Qué quedó

Usuarios (lista, perfil, administración), productos (catálogo con filtros y cercanía,
CRUD con permisos, favoritos), relaciones con DataLoader (`Product.seller`,
`Product.favoritesCount`, `User.products`), fragments y operaciones documentadas en
`docs/graphql/`, pruebas unitarias (296) y E2E (21).

## Cómo agregar un loader

Los loaders se crean una vez por petición en `LoadersService.create()`
(`src/common/loaders/loaders.service.ts`) y llegan al contexto de GraphQL. Evitan el
N+1: juntan las claves que se piden en el mismo ciclo y hacen una sola consulta.

1. Agrega el campo a la interfaz `Loaders` y créalo en `create()` con un método
   privado que devuelva **un resultado por clave y en el mismo orden** (si falta,
   `null` o `0`, nunca omitirlo).
2. En el resolver, inyecta `@Loaders() loaders: Loaders` en un `@ResolveField` y
   llama `loaders.miLoader.load(clave)`.
3. Pruébalo en `loaders.service.spec.ts`: varias `load` juntas hacen una consulta.

Para revisar el N+1 arranca con `DB_LOGGING=true` y cuenta las consultas de la
petición.

## Cómo escribir un E2E

Usa `test/utils/gql.ts`:

```ts
const app = await createTestApp();           // mismo pipe y filtro que main.ts
const user = await registerUser(app, 'tag'); // cuenta nueva con token
await grantRoles(app, user.id, [ValidRoles.ADMIN]);
const res = await gql(
  app,
  loadOperation('productos.graphql', 'CreateProduct'), // operación + sus fragments
  { input: { ... } },
  user.token,
);
expect(errorCode(res)).toBe('FORBIDDEN');    // o res.data
await cleanupTestUsers(app);                 // borra los e2e-*@trendy.test
```

Los correos de prueba usan `e2e-<tag>-...@trendy.test`; `cleanupTestUsers` los borra
con sus productos y favoritos. Las transacciones tienen `ON DELETE RESTRICT`: si tu
prueba crea transacciones, bórralas antes de limpiar los usuarios.

## Convención de fragments

- Los conjuntos de campos viven solo en `docs/graphql/fragments.graphql`; los archivos
  de operaciones únicamente los expanden con `...Nombre`.
- Cada operación tiene nombre único (`CreateProduct`) y un comentario
  `# Variables:` con un JSON de ejemplo.
- `UserBasic` es `on UserProfile`, una interfaz que implementan `User` y `PublicUser`:
  sirve en ambos. Si agregas un tipo de usuario, haz que implemente `UserProfile`.
- Para pegar una operación en Apollo Sandbox, copia también los fragments que usa
  (`loadOperation` lo hace sola en las pruebas).
- Tus operaciones van en archivos nuevos o en `docs/graphql/` con el mismo formato.

## Seed

`npm run seed` crea los usuarios y después 15 productos de Cali (`seedProducts` en
`src/seed/seed-data.ts`, cargados por `seed-products.ts`). Es idempotente: un producto
que ya existe conserva su estado y sus visitas. Para tus datos agrega
`seedTransactions` y `seedReviews` en `seed-data.ts`, un `seed-transactions.ts` como
`seed-products.ts` y llámalo desde `seed.ts` después de los productos. Trendy ya tiene
una transacción COMPLETED de ejemplo (`seedTransactions[0]`) sobre el producto
`bbbbbbbb-…`, que aquí ya está en estado SOLD.

## Pendiente en `docs/roles.md`

Las filas de transacciones, reseñas y verificación siguen en «Pendiente»
(`myTransactions`, `createTransaction`, `transaction`, `updateTransactionStatus`,
`confirmMeetingPoint`, `adminTransactions`, `reviews`, `review`, `createReview`,
`updateReview`, `deleteReview`, `requestVerification`, `pendingVerifications`,
`resolveVerification`).

## Cosas que cambian con tus tareas

- **Producto reservado:** hoy «transacción activa» se detecta por `status = RESERVED`
  (la entidad `Transaction` no estaba en este repo). Al portarla, `deleteProduct`
  sigue funcionando; solo asegúrate de que crear una transacción reserve el producto.
- **Caché del catálogo:** si cambias el estado de un producto, llama a
  `ProductService.invalidateFeedCache(neighborhoodId)`.
- **`User.products`** vive en `src/product/user-products.resolver.ts` para evitar una
  dependencia circular entre `UserModule` y `ProductModule`.
