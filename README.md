# Trendy GraphQL

API GraphQL de **Trendy**, un marketplace hiperlocal de artículos de segunda mano en Cali.
Las personas publican lo que ya no usan, otras lo compran o lo intercambian, acuerdan un
punto de encuentro, completan el intercambio y se califican entre sí.

Es la migración a GraphQL de la API REST de
[TrendyGerencia](https://github.com/andresMC21/TrendyGerencia) (carpeta `back/`). Conserva
todas sus funcionalidades y aprovecha GraphQL para pedir en una sola petición un producto,
sus transacciones, los participantes y sus reseñas.

| Módulo | Qué hace |
| --- | --- |
| Usuarios | Registro, login con JWT, logout, perfil propio, lista de usuarios y administración (el superadmin crea, edita, cambia roles, desactiva y elimina cuentas). |
| Módulo 1 · Productos | CRUD de publicaciones: cada persona gestiona las suyas y el superadmin (y el moderador) las de cualquiera. Catálogo con filtros, búsqueda por cercanía y favoritos. |
| Módulo 2 · Transacciones y reseñas | Un comprador inicia la compra de un producto (queda reservado), los participantes acuerdan punto y fecha, la completan (queda vendido) o la cancelan (vuelve al catálogo) y luego se reseñan. |
| Moderación | Solicitud y revisión de la verificación de identidad. |

El informe del taller está en [`docs/informe-graphql.pdf`](docs/informe-graphql.pdf).

## Contenido

- [Stack](#stack)
- [URL desplegada](#url-desplegada)
- [Ejecutar en local](#ejecutar-en-local)
- [Autenticación y usuarios de prueba](#autenticación-y-usuarios-de-prueba)
- [Roles](#roles)
- [Operaciones](#operaciones)
- [Tipos de entrada y validaciones](#tipos-de-entrada-y-validaciones)
- [Manejo de errores](#manejo-de-errores)
- [Fragments](#fragments)
- [Archivo para revisar las funcionalidades](#archivo-para-revisar-las-funcionalidades)
- [Pruebas y CI/CD](#pruebas-y-cicd)
- [Estructura de carpetas](#estructura-de-carpetas)
- [Qué no se alcanzó y dificultades](#qué-no-se-alcanzó-y-dificultades)

## Stack

- **NestJS 12** con **TypeScript** estricto (`strict: true`, sin `any`).
- **GraphQL code-first** con `@nestjs/graphql`, `@nestjs/apollo` y Apollo Server 5. El
  schema se genera desde las clases (`schema.gql` está versionado).
- **PostgreSQL 16 + PostGIS** con **TypeORM** y migraciones.
- **JWT** con Passport (`passport-jwt`); el logout invalida el token con `tokenVersion`.
- **class-validator** / **class-transformer** para validar cada `@InputType` y `@ArgsType`.
- **DataLoader** para resolver relaciones sin el problema N+1.
- **Jest** (unitarias) y **supertest** (E2E), **oxlint** y **Prettier**.
- **GitHub Actions** (CI) y **Render** (despliegue).

## URL desplegada

- API: <https://trendy-graphql-api.onrender.com/graphql>
- Health check: <https://trendy-graphql-api.onrender.com/api/health>

Render duerme el servicio gratuito tras 15 minutos sin tráfico; el workflow `keepalive.yml`
lo mantiene despierto, pero si se durmió, la primera petición tarda unos 50 segundos. Apollo
Sandbox y la introspección están activos para poder revisar la API.

## Ejecutar en local

Requisitos: **Node 24.9 o superior** (Jest necesita `require(esm)`), npm y Docker.

```bash
cp .env.example .env        # en PowerShell: Copy-Item .env.example .env
npm ci
docker compose up -d        # PostgreSQL 16 + PostGIS en el puerto 5433
npm run migration:run
npm run seed                # usuarios, productos, una transacción y reseñas
npm run start:dev
```

- Apollo Sandbox: <http://localhost:3000/graphql>
- Health check: <http://localhost:3000/api/health>

### Variables de entorno (`.env`)

| Variable | Ejemplo | Para qué sirve |
| --- | --- | --- |
| `DATABASE_URL` | `postgres://trendy:trendy@localhost:5433/trendy` | Conexión a PostgreSQL (coincide con `docker-compose.yml`). |
| `DB_SSL` | `false` | `true` en bases que exigen SSL. |
| `DB_LOGGING` | `false` | `true` imprime cada consulta SQL (sirve para revisar el N+1). |
| `JWT_SECRET` | `cambia-este-secreto-local` | Secreto para firmar los JWT. |
| `JWT_EXPIRES_IN` | `1h` | Vigencia del token. |
| `PORT` | `3000` | Puerto HTTP. |
| `FEED_CACHE_TTL_SECONDS` | `30` | Segundos que se guarda en caché el catálogo (0 la apaga). |

### Scripts

| Script | Qué hace |
| --- | --- |
| `npm run start:dev` | Servidor con recarga automática. |
| `npm run build` / `npm run start:prod` | Compila a `dist/` y lo ejecuta. |
| `npm run migration:run` | Aplica las migraciones pendientes. |
| `npm run seed` | Carga los datos de prueba (idempotente). |
| `npm run lint` | oxlint sobre `src` y `test`. |
| `npm test` / `npm run test:cov` | Pruebas unitarias (con cobertura). |
| `npm run test:e2e` | Pruebas E2E contra la base de datos real. |

## Autenticación y usuarios de prueba

Hay un único endpoint: `POST /graphql`. `register` y `login` son públicas; **todas las demás
operaciones exigen** el encabezado:

```
Authorization: Bearer <token>
```

El token sale de `login` o `register`:

```graphql
mutation Login($input: LoginInput!) {
  login(input: $input) {
    token
    user { id email role }
  }
}
```

Variables: `{ "input": { "email": "admin@trendy.local", "password": "Admin1234" } }`

En Apollo Sandbox el encabezado se agrega en la pestaña **Headers**. Después de `logout`, o
si un ADMIN desactiva la cuenta, el token deja de servir (`UNAUTHENTICATED`).

Usuarios que crea `npm run seed` (datos de demostración):

| Rol | Correo | Contraseña |
| --- | --- | --- |
| ADMIN (superadmin) | admin@trendy.local | Admin1234 |
| MODERATOR | moderador@trendy.local | Mod12345 |
| USER | ana@trendy.local | Ana12345 |
| USER | carlos@trendy.local | Carlos12 |
| USER | demo@trendy.local | Trendy123 |
| USER | maria.compradora@trendy.local | Maria2026 |
| USER | camilo.vendedor@trendy.local | Camilo2026 |
| USER | valentina@trendy.local | Valen2026 |
| USER | santiago@trendy.local | Santi2026 |
| USER | luisa@trendy.local | Luisa2026 |
| USER | andres@trendy.local | Andres2026 |

El seed también crea 15 productos y una transacción completada (María le compró a Ana el
set de libros `bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb`) con una reseña de cada una.

## Roles

| Rol en la API | Equivale a |
| --- | --- |
| `ADMIN` | **Superadmin** del enunciado: gestiona usuarios y cualquier contenido. |
| `USER` | **Usuario regular**. |
| `MODERATOR` | Rol adicional heredado de Trendy: revisa verificaciones y puede editar o retirar productos. |

La matriz completa de operación × rol está en [`docs/roles.md`](docs/roles.md). Los permisos
se aplican con el decorador `@Auth(...roles)` (guards `GqlAuthGuard` y `GqlRolesGuard`) y,
cuando dependen del dueño del recurso, en el servicio.

## Operaciones

`Rol` indica quién puede ejecutarla. «Autenticado» es cualquier usuario con token válido.
Los argumentos `page` (desde 1) y `limit` (1 a 100) tienen valores por defecto 1 y 20.

| Operación | Tipo | Rol | Argumentos | Retorna | Descripción |
| --- | --- | --- | --- | --- | --- |
| `adminTransactions` | query | ADMIN | `limit: Int!`, `page: Int!`, `productId: ID`, `status: TransactionStatus`, `userId: ID` | `PaginatedTransactions!` | Todas las transacciones, con filtros por estado, producto y participante. Solo ADMIN (superadmin). |
| `adminUser` | query | ADMIN, MODERATOR | `id: ID!` | `User!` | Perfil completo de cualquier cuenta, incluso desactivada. NOT_FOUND si no existe. Solo ADMIN y MODERATOR. |
| `adminUsers` | query | ADMIN, MODERATOR | `isActive: Boolean`, `limit: Int!`, `page: Int!`, `role: Role`, `search: String`, `verificationStatus: VerificationStatus` | `PaginatedUsers!` | Lista paginada de todas las cuentas con su perfil completo (correo, roles, estado). Filtra por rol, estado activo, verificación y texto en el correo o el nombre. Solo ADMIN y MODERATOR. |
| `me` | query | Autenticado | — | `User!` | Perfil del usuario autenticado. |
| `myFavorites` | query | Autenticado | `limit: Int!`, `page: Int!` | `PaginatedProducts!` | Mis productos favoritos, del más reciente al más antiguo; no incluye los retirados. |
| `myProducts` | query | Autenticado | `limit: Int!`, `page: Int!` | `PaginatedProducts!` | Mis publicaciones en cualquier estado, incluidas las retiradas, de la más reciente a la más antigua. |
| `myTransactions` | query | Autenticado | `limit: Int!`, `page: Int!`, `role: TransactionRole`, `status: TransactionStatus` | `PaginatedTransactions!` | Transacciones en las que participo, de la más reciente a la más antigua. Filtra por estado y por papel (BUYER o SELLER). |
| `pendingVerifications` | query | MODERATOR, ADMIN | `limit: Int!`, `page: Int!` | `PaginatedUsers!` | Solicitudes de verificación pendientes, de la más antigua a la más reciente. Solo MODERATOR y ADMIN. |
| `product` | query | Autenticado | `id: ID!` | `Product!` | Detalle de un producto publicado; suma una visita. NOT_FOUND si no existe o fue retirado. |
| `products` | query | Autenticado | `category: String`, `condition: ProductCondition`, `limit: Int!`, `maxPrice: Int`, `minPrice: Int`, `near: NearInput`, `neighborhoodId: String`, `page: Int!`, `search: String`, `sort: ProductSort!` | `PaginatedProducts!` | Catálogo de productos disponibles, con filtros por texto, barrio, categoría, condición y precio, búsqueda por cercanía (near), orden y paginación. |
| `review` | query | Autenticado | `id: ID!` | `Review!` | Una reseña por id. NOT_FOUND si no existe. |
| `reviews` | query | Autenticado | `limit: Int!`, `page: Int!`, `reviewerId: ID`, `targetUserId: ID`, `transactionId: ID` | `PaginatedReviews!` | Reseñas, de la más reciente a la más antigua. Filtra por usuario reseñado, autor o transacción. |
| `transaction` | query | Participante o ADMIN | `id: ID!` | `Transaction!` | Detalle de una transacción. Solo sus participantes o un ADMIN (FORBIDDEN para los demás); NOT_FOUND si no existe. |
| `user` | query | Autenticado | `id: ID!` | `PublicUser!` | Perfil público de un usuario activo. NOT_FOUND si no existe o está desactivado. |
| `users` | query | Autenticado | `limit: Int!`, `page: Int!`, `search: String` | `PaginatedPublicUsers!` | Lista paginada de usuarios activos con sus datos públicos (sin correo ni roles). Busca solo por nombre. |
| `changeEmail` | mutation | Autenticado | `input: ChangeEmailInput!` | `User!` | Cambia el correo. BAD_USER_INPUT si la contraseña es incorrecta; CONFLICT si el correo está en uso. |
| `changePassword` | mutation | Autenticado | `input: ChangePasswordInput!` | `Boolean!` | Cambia la contraseña. BAD_USER_INPUT si la actual es incorrecta o la nueva es igual. |
| `changeUserRoles` | mutation | ADMIN | `id: ID!`, `roles: [Role!]!` | `User!` | Reemplaza los roles de una cuenta. FORBIDDEN si el ADMIN intenta quitarse su propio rol de ADMIN. Solo ADMIN. |
| `confirmMeetingPoint` | mutation | Participante | `id: ID!`, `input: ConfirmPointInput!` | `Transaction!` | Un participante confirma el punto y la fecha (futura) de encuentro; la transacción pasa a AGREED_POINT. BAD_USER_INPUT si ya está completada o cancelada, o si la fecha no es futura; FORBIDDEN si no participa. |
| `createProduct` | mutation | Autenticado | `input: CreateProductInput!` | `Product!` | Publica un producto; el vendedor es el usuario autenticado y queda AVAILABLE. |
| `createReview` | mutation | Participante de una transacción COMPLETED | `input: CreateReviewInput!` | `Review!` | Reseña a la otra persona de una transacción completada y recalcula su promedio. FORBIDDEN si no participó; CONFLICT si la transacción no está completada o ya la reseñó; NOT_FOUND si no existe. |
| `createTransaction` | mutation | Autenticado (no el dueño) | `input: CreateTransactionInput!` | `Transaction!` | Inicia la compra de un producto y lo reserva; la transacción queda PENDING. NOT_FOUND si el producto no existe o fue retirado; FORBIDDEN si es propio; CONFLICT si ya está reservado o vendido. |
| `createUser` | mutation | ADMIN | `input: CreateUserInput!` | `User!` | Crea una cuenta activa con los roles indicados. CONFLICT si el correo ya está registrado. Solo ADMIN. |
| `deleteProduct` | mutation | Dueño, ADMIN o MODERATOR | `id: ID!` | `Boolean!` | Retira un producto (borrado lógico). Solo su dueño, un ADMIN o un MODERATOR. CONFLICT si está reservado con una transacción activa; NOT_FOUND si no existe o ya fue retirado. |
| `deleteReview` | mutation | Autor o ADMIN | `id: ID!` | `Boolean!` | Elimina una reseña y recalcula el promedio. Solo su autor o un ADMIN (FORBIDDEN para los demás). |
| `deleteUser` | mutation | ADMIN | `id: ID!` | `Boolean!` | Elimina una cuenta de forma lógica: queda desactivada y sus productos, transacciones y reseñas se conservan. NOT_FOUND si no existe; FORBIDDEN si el ADMIN se elimina a sí mismo. Solo ADMIN. |
| `login` | mutation | Público | `input: LoginInput!` | `AuthPayload!` | Inicia sesión. UNAUTHENTICATED si las credenciales no son válidas. |
| `logout` | mutation | Autenticado | — | `Boolean!` | Cierra la sesión. Después del logout el token usado (y cualquier otro emitido antes) deja de servir. |
| `register` | mutation | Público | `input: RegisterInput!` | `AuthPayload!` | Crea una cuenta USER y devuelve su token. CONFLICT si el correo ya existe. |
| `requestVerification` | mutation | Autenticado | — | `User!` | Pide la verificación de mi identidad; mi estado pasa a PENDING. CONFLICT si ya está en revisión o verificada. |
| `resolveVerification` | mutation | MODERATOR, ADMIN | `input: VerificationDecisionInput!`, `userId: ID!` | `User!` | Aprueba (VERIFIED) o rechaza (REJECTED, con motivo obligatorio) una solicitud. FORBIDDEN si es la propia; CONFLICT si no está pendiente; NOT_FOUND si el usuario no existe. Solo MODERATOR y ADMIN. |
| `setUserActive` | mutation | ADMIN | `id: ID!`, `isActive: Boolean!` | `User!` | Activa o desactiva una cuenta. Desactivarla invalida todos sus tokens. FORBIDDEN si el ADMIN se desactiva a sí mismo. Solo ADMIN. |
| `toggleFavorite` | mutation | Autenticado | `productId: ID!` | `Product!` | Marca o desmarca un producto como favorito del usuario autenticado y lo devuelve con isFavorite actualizado. NOT_FOUND si no existe o fue retirado. |
| `updateMe` | mutation | Autenticado | `input: UpdateMeInput!` | `User!` | Actualiza el propio perfil. |
| `updateProduct` | mutation | Dueño, ADMIN o MODERATOR | `id: ID!`, `input: UpdateProductInput!` | `Product!` | Edita un producto AVAILABLE. Solo su dueño, un ADMIN o un MODERATOR (FORBIDDEN para los demás). CONFLICT si está reservado o vendido; NOT_FOUND si no existe o fue retirado. |
| `updateReview` | mutation | Autor o ADMIN | `id: ID!`, `input: UpdateReviewInput!` | `Review!` | Edita la calificación o el comentario y recalcula el promedio. Solo su autor o un ADMIN (FORBIDDEN para los demás). |
| `updateTransactionStatus` | mutation | Participante o ADMIN | `id: ID!`, `input: UpdateTransactionStatusInput!` | `Transaction!` | Cambia el estado: PENDING → CANCELLED, AGREED_POINT → COMPLETED o CANCELLED. Completar marca el producto como vendido; cancelar lo devuelve al catálogo. BAD_USER_INPUT si la transición no es válida; FORBIDDEN si no participa ni es ADMIN. |
| `updateUser` | mutation | ADMIN | `id: ID!`, `input: AdminUpdateUserInput!` | `User!` | Edita el nombre, la presentación, la foto o el correo de una cuenta. NOT_FOUND si no existe; CONFLICT si el correo está en uso. Solo ADMIN. |

### Relaciones (campos que se resuelven aparte)

| Campo | Retorna | Notas |
| --- | --- | --- |
| `Product.seller` | `PublicUser!` | DataLoader `userById`. |
| `Product.favoritesCount`, `Product.isFavorite` | `Int!`, `Boolean!` | DataLoader. |
| `Product.transactions` | `[Transaction!]!` | **Relación módulo 1 → módulo 2.** Solo dueño o ADMIN; los demás reciben `[]`. |
| `Transaction.product` | `Product!` | **Relación módulo 2 → módulo 1.** DataLoader `productById`. |
| `Transaction.buyer`, `Transaction.seller` | `PublicUser!` | DataLoader `userById`. |
| `Transaction.reviews` | `[Review!]!` | DataLoader `reviewsByTransactionId`. |
| `Review.transaction` | `Transaction` | Solo participantes o ADMIN; los demás reciben `null`. |
| `Review.reviewer`, `Review.reviewed` | `PublicUser!` | DataLoader `userById`. |
| `User.products`, `PublicUser.products` | `PaginatedProducts!` | Productos disponibles del usuario. |
| `User.reviewsReceived`, `PublicUser.reviewsReceived` | `PaginatedReviews!` | Reseñas que recibió. |

Ejemplo: un producto con sus transacciones, el comprador y las reseñas, en una sola petición.

```graphql
query ProductWithTransactions($id: ID!) {
  product(id: $id) {
    title
    status
    transactions {
      status
      meetingAt
      buyer { fullName ratingAverage }
      reviews { rating comment reviewer { fullName } }
    }
  }
}
```

### Ciclo de vida de una transacción

```
createTransaction ──► PENDING ──confirmMeetingPoint──► AGREED_POINT ──► COMPLETED
                         │                                  │
                         └──────────► CANCELLED ◄───────────┘
```

| Evento | Producto |
| --- | --- |
| `createTransaction` | `AVAILABLE → RESERVED` |
| `updateTransactionStatus(COMPLETED)` | `RESERVED → SOLD` |
| `updateTransactionStatus(CANCELLED)` | `RESERVED → AVAILABLE` |

Una transición no permitida (por ejemplo completar dos veces) responde `BAD_USER_INPUT`.

## Tipos de entrada y validaciones

Cada campo de un `@InputType` o `@ArgsType` se valida con class-validator. Los campos que no
están declarados se rechazan (`forbidNonWhitelisted`), y los textos se recortan antes de
validar.

### Enums

| Enum | Valores |
| --- | --- |
| `ProductCondition` | `LIKE_NEW`, `NEW`, `USED` |
| `ProductSort` | `DISTANCE`, `POPULAR`, `PRICE_ASC`, `PRICE_DESC`, `RECENT` |
| `ProductStatus` | `AVAILABLE`, `REMOVED`, `RESERVED`, `SOLD` |
| `Role` | `ADMIN`, `MODERATOR`, `USER` |
| `TransactionRole` | `BUYER`, `SELLER` |
| `TransactionStatus` | `AGREED_POINT`, `CANCELLED`, `COMPLETED`, `PENDING` |
| `VerificationStatus` | `PENDING`, `REJECTED`, `UNVERIFIED`, `VERIFIED` |

### Inputs

**`AdminUpdateUserInput`** — Cambios del superadmin sobre otra cuenta.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `email` | `String` | Nuevo correo, único, de máximo 254 caracteres. |
| `fullName` | `String` | Nombre de 2 a 100 caracteres. No se puede cambiar con la identidad verificada o en revisión. |
| `info` | `String` | Presentación de hasta 300 caracteres. |
| `photoUrl` | `String` | URL http(s) o data URL JPEG/PNG/WebP. null quita la foto. |

**`ChangeEmailInput`** — Cambio de correo.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `currentPassword` | `String!` | Contraseña actual. |
| `newEmail` | `String!` | Nuevo correo, que no esté en uso. |

**`ChangePasswordInput`** — Cambio de contraseña.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `currentPassword` | `String!` | Contraseña actual. |
| `newPassword` | `String!` | Nueva contraseña, distinta, de 8 a 12 caracteres. |

**`ConfirmPointInput`** — Punto y fecha de encuentro de la transacción.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `meetingAt` | `DateTime!` | Fecha y hora del encuentro (ISO 8601); debe ser futura. |
| `point` | `GeoPointInput!` | Punto de encuentro (latitud y longitud). |

**`CreateProductInput`** — Datos para publicar un producto.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `acceptsBarter` | `Boolean` | Indica si se acepta trueque; por defecto false. |
| `category` | `String!` | Categoría, de máximo 60 caracteres. |
| `condition` | `ProductCondition!` | Estado físico. |
| `description` | `String!` | Descripción, de máximo 1000 caracteres. |
| `estimatedWeightKg` | `Float` | Peso estimado en kilogramos (mayor que 0, hasta 100 000). |
| `location` | `GeoPointInput!` | Ubicación del producto. |
| `neighborhoodId` | `String!` | Barrio del producto (filtro hiperlocal). |
| `photoUrl` | `String` | Foto: URL http(s), imagen como data URL o ruta del catálogo de ejemplo. |
| `price` | `Int` | Precio en pesos, entero mayor o igual que 0; si se omite es 0 (donación o trueque). |
| `title` | `String!` | Título, de 3 a 80 caracteres. |

**`CreateReviewInput`** — Datos para reseñar una transacción completada.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `comment` | `String` | Comentario opcional (máximo 500 caracteres). |
| `rating` | `Int!` | Calificación entera de 1 a 5. |
| `transactionId` | `ID!` | Transacción completada (UUID). |

**`CreateTransactionInput`** — Datos para iniciar la compra de un producto.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `message` | `String` | Mensaje opcional para el vendedor (máximo 500 caracteres). |
| `productId` | `ID!` | Producto que se quiere comprar (UUID). |

**`CreateUserInput`** — Datos para que el superadmin cree una cuenta.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `email` | `String!` | Correo único, de máximo 254 caracteres. |
| `fullName` | `String!` | Nombre completo, de 2 a 100 caracteres. |
| `password` | `String!` | Contraseña de 8 a 12 caracteres. |
| `roles` | `[Role!]!` | Roles de la cuenta: al menos uno y sin repetir. |

**`GeoPointInput`** — Ubicación en grados decimales.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `lat` | `Float!` | Latitud, entre -90 y 90. |
| `lng` | `Float!` | Longitud, entre -180 y 180. |

**`LoginInput`** — Credenciales para iniciar sesión.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `email` | `String!` | Correo registrado. |
| `password` | `String!` | Contraseña de la cuenta. |

**`NearInput`** — Punto y radio para buscar productos cercanos.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `lat` | `Float!` | Latitud, entre -90 y 90. |
| `lng` | `Float!` | Longitud, entre -180 y 180. |
| `radius` | `Float!` | Radio en kilómetros, de 0.1 a 50. |

**`RegisterInput`** — Datos para crear una cuenta.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `email` | `String!` | Correo único, de máximo 254 caracteres. |
| `fullName` | `String!` | Nombre completo, de 2 a 100 caracteres. |
| `password` | `String!` | Contraseña de 8 a 12 caracteres. |

**`UpdateMeInput`** — Cambios del propio perfil.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `avatar` | `String` | Avatar «objeto:#COLOR». null vuelve al automático. |
| `fullName` | `String` | Nombre de 2 a 100 caracteres. No se puede cambiar con la identidad verificada o en revisión. |
| `info` | `String` | Presentación de hasta 300 caracteres. |
| `photoUrl` | `String` | URL http(s) o data URL JPEG/PNG/WebP. null quita la foto. |

**`UpdateProductInput`** — Cambios a un producto publicado.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `acceptsBarter` | `Boolean` | Indica si se acepta trueque; por defecto false. |
| `category` | `String` | Categoría, de máximo 60 caracteres. |
| `condition` | `ProductCondition` | Estado físico. |
| `description` | `String` | Descripción, de máximo 1000 caracteres. |
| `estimatedWeightKg` | `Float` | Peso estimado en kilogramos (mayor que 0, hasta 100 000). |
| `location` | `GeoPointInput` | Ubicación del producto. |
| `neighborhoodId` | `String` | Barrio del producto (filtro hiperlocal). |
| `photoUrl` | `String` | Foto: URL http(s), imagen como data URL o ruta del catálogo de ejemplo. |
| `price` | `Int` | Precio en pesos, entero mayor o igual que 0; si se omite es 0 (donación o trueque). |
| `title` | `String` | Título, de 3 a 80 caracteres. |

**`UpdateReviewInput`** — Cambios a una reseña.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `comment` | `String` | Comentario opcional (máximo 500 caracteres). |
| `rating` | `Int` | Calificación entera de 1 a 5. |

**`UpdateTransactionStatusInput`** — Nuevo estado. Transiciones permitidas: PENDING → CANCELLED, AGREED_POINT → COMPLETED y AGREED_POINT → CANCELLED. Para pasar a AGREED_POINT se usa confirmMeetingPoint.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `status` | `TransactionStatus!` | Estado de destino. |

**`VerificationDecisionInput`** — Decisión sobre una solicitud de verificación.

| Campo | Tipo | Validación |
| --- | --- | --- |
| `approved` | `Boolean!` | true aprueba la identidad; false la rechaza. |
| `reason` | `String` | Motivo, de hasta 300 caracteres. Obligatorio si approved es false. |

## Manejo de errores

Todos los errores tienen la misma forma: un `message` legible y un `extensions.code` estable.
Las excepciones de NestJS se traducen en `src/common/errors/format-error.ts`.

| Código | Cuándo |
| --- | --- |
| `UNAUTHENTICATED` | Falta el token, es inválido, expiró, se cerró la sesión o la cuenta está desactivada. Credenciales erróneas en `login`. |
| `FORBIDDEN` | El rol no alcanza o el recurso no es tuyo (editar el producto de otro, ver una transacción ajena, comprar tu propio producto). |
| `BAD_USER_INPUT` | Falla una validación de entrada (con el detalle por campo en `extensions.fields`) o una regla de negocio como una transición de estado inválida. |
| `NOT_FOUND` | El registro no existe (o el producto fue retirado). |
| `CONFLICT` | Correo ya registrado, producto ya reservado, reseña repetida, verificación ya en revisión. |
| `INTERNAL_SERVER_ERROR` | Error inesperado. En producción el mensaje es genérico. |

Ejemplo de validación (`createReview` con `rating: 6`):

```json
{
  "errors": [
    {
      "message": "Los datos de entrada no son válidos",
      "path": ["createReview"],
      "extensions": {
        "code": "BAD_USER_INPUT",
        "fields": [
          { "field": "rating", "messages": ["rating must not be greater than 5"] }
        ]
      }
    }
  ],
  "data": null
}
```

Ejemplo de permiso (`transaction` consultada por alguien que no participa):

```json
{
  "errors": [
    {
      "message": "Solo los participantes de la transacción o un ADMIN pueden verla",
      "path": ["transaction"],
      "extensions": { "code": "FORBIDDEN" }
    }
  ],
  "data": null
}
```

Con `NODE_ENV=production` no se incluye el `stacktrace` y los errores internos no revelan su
detalle; los 5xx quedan en el log del servidor (`GqlExceptionFilter`).

## Fragments

Las operaciones están en [`docs/graphql/`](docs/graphql), una por archivo de módulo:
`auth.graphql`, `usuarios.graphql`, `productos.graphql`, `transacciones.graphql`,
`resenas.graphql` y `moderacion.graphql`. Cada una trae sus variables de ejemplo.

Todos los conjuntos de campos se definen una sola vez en
[`docs/graphql/fragments.graphql`](docs/graphql/fragments.graphql) y las operaciones solo
los expanden:

| Fragment | Sobre | Lo usan |
| --- | --- | --- |
| `UserBasic` | `UserProfile` (interfaz de `User` y `PublicUser`) | Todos los fragments con usuarios. |
| `UserSelf`, `UserAdmin`, `UserPublicProfile`, `UserVerification` | `User` / `PublicUser` | Mi cuenta, administración, perfil público, moderación. |
| `ProductCard`, `ProductDetail` | `Product` | Catálogo y detalle; `ProductCard` también en transacciones. |
| `TransactionSummary`, `TransactionDetail` | `Transaction` | Listas y detalle; el detalle incluye `ReviewFields`. |
| `ReviewFields` | `Review` | Reseñas, detalle de transacción. |
| `*Page` | Tipos paginados | Todas las listas. |

Las pruebas E2E cargan las operaciones de estos mismos archivos (`loadOperation` en
`test/utils/gql.ts`), de modo que lo documentado es exactamente lo que se prueba. Para pegar
una operación en Apollo Sandbox hay que copiar también los fragments que usa.

## Archivo para revisar las funcionalidades

[`postman/TrendyGraphQL.postman_collection.json`](postman/TrendyGraphQL.postman_collection.json)
es una colección de Postman con **68 requests GraphQL** en 7 carpetas (autenticación,
usuarios, productos, transacciones, reseñas, moderación y cierre de sesión), que incluyen los
casos de error esperados.

1. Importarla en Postman (**Import → archivo**).
2. Ajustar la variable de colección `baseUrl` (`http://localhost:3000` o la URL de Render).
3. Con el seed cargado, **Run collection** en orden. Los logins guardan los tokens de cada
   rol y cada request guarda los ids que usan las siguientes: no hay que editar nada a mano.

Cada request trae pruebas (`pm.test`) que verifican la respuesta o el `extensions.code` del
error esperado. También se puede correr desde la terminal:

```bash
npx newman run postman/TrendyGraphQL.postman_collection.json --env-var baseUrl=http://localhost:3000
```

## Pruebas y CI/CD

- **Unitarias** (`npm test`): resolvers, servicios, guards, inputs, loaders, `formatError` y
  el schema. Cobertura global mínima del 80 % (`npm run test:cov`).
- **E2E** (`npm run test:e2e`): levantan la app completa contra PostgreSQL y usan las
  operaciones de `docs/graphql`. Cubren autenticación, usuarios, productos, el flujo de
  transacción y reseña, moderación y un caso de cada código de error (también en modo
  producción, sin stacktrace).
- **CI** (`.github/workflows/ci.yml`): en cada push y PR a `main` y `develop` levanta
  PostGIS, aplica migraciones y corre lint, pruebas con cobertura, E2E y build.
- **CD**: en un push a `main`, si las pruebas pasan, el CI llama al Deploy Hook de Render
  (secret `RENDER_DEPLOY_HOOK`). `render.yaml` define la base de datos y el servicio; al
  arrancar aplica migraciones y carga el seed.
- **Keep-alive** (`.github/workflows/keepalive.yml`): cada 5 minutos llama a `/api/health`
  para que Render no duerma el servicio. La URL se toma de la variable del repositorio
  `RENDER_HEALTH_URL` (por defecto `https://trendy-graphql-api.onrender.com/api/health`).

## Estructura de carpetas

```
src/
├── auth/            register, login, me, logout; guards y decoradores @Auth y @CurrentUser
├── common/          args y tipos paginados, errores (formatError), DataLoader, validadores
├── database/        configuración de TypeORM y migraciones
├── graphql/         configuración de Apollo y prueba del schema
├── user/            usuarios, administración (superadmin) y moderación
├── product/         módulo 1: productos y favoritos
├── transaction/     módulo 2: transacciones y relación con productos
├── review/          módulo 2: reseñas y calificaciones
└── seed/            datos de prueba
test/                pruebas E2E y utilidades (gql, loadOperation)
docs/graphql/        operaciones y fragments
docs/roles.md        matriz de roles
docs/informe-graphql.pdf  informe del taller
postman/             colección para revisar las funcionalidades
```

Cada módulo sigue la misma organización: `entities/` (TypeORM), `types/` (`@ObjectType`),
`inputs/` y `args/` (entrada validada), `enums/`, `*.service.ts` (reglas de negocio) y
`*.resolver.ts` (operaciones GraphQL).

## Qué no se alcanzó y dificultades

**No se alcanzó o quedó simplificado:**

- **Chat de la transacción.** Trendy REST tiene la tabla `transaction_message`; la migración
  está, pero no se expuso en GraphQL.
- **Propuesta y rechazo del punto de encuentro.** En REST una persona proponía y la otra
  aceptaba o rechazaba (columnas `rejected*`). Aquí `confirmMeetingPoint` lo confirma
  cualquiera de los dos participantes en un solo paso.
- **Doble confirmación de la entrega.** En REST el vendedor y el comprador confirmaban por
  separado; aquí `COMPLETED` registra las dos confirmaciones a la vez.
- **Puntos seguros.** REST usaba un catálogo de puntos (`safePointId`); aquí el encuentro es
  una coordenada libre (`meetingPoint`, migración `AddTransactionMeetingPoint`).
- **Rol literal `SUPERADMIN`.** Se conservó `ADMIN` para no migrar el enum de la base.
- **Seguridad del schema en producción.** La introspección y Apollo Sandbox quedan activos
  para la revisión; no se limitó la profundidad de las queries.
- **N+1 en relaciones paginadas.** `User.products` y `User.reviewsReceived` hacen una
  consulta por usuario cuando se piden dentro de una lista (las demás relaciones usan
  DataLoader).

**Dificultades:**

- **Dependencias circulares entre módulos.** `Product.transactions` y `User.reviewsReceived`
  se declararon en resolvers del módulo que depende del otro
  (`product-transactions.resolver.ts`, `user-reviews.resolver.ts`), como ya se hacía con
  `User.products`.
- **Validación de varios `@Args()`.** Con `forbidNonWhitelisted`, el `ValidationPipe` valida
  cada `@Args()` sin nombre con todos los argumentos de la operación; por eso `id` e `input`
  van en una sola clase `@ArgsType` (`UpdateProductArgs`, `UpdateReviewArgs`…).
- **Carreras al reservar.** Dos compradores podían reservar el mismo producto; se resolvió
  con un `UPDATE … WHERE status = 'AVAILABLE'` dentro de una transacción de base de datos y
  el índice único de transacciones activas.
- **Jest y ESM.** NestJS 12 se publica como ESM: las pruebas necesitan Node 24.9 o superior.
- **Fragments sobre `User` y `PublicUser`.** Un fragment `on PublicUser` no se puede expandir
  sobre `User`; se creó la interfaz `UserProfile` para compartir `UserBasic`.
