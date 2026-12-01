# Roles y permisos

El enunciado pide dos roles: **superadmin** y **usuario regular**.

| Rol en la API | Equivale a |
| --- | --- |
| `ADMIN` | Superadmin |
| `USER` | Usuario regular |
| `MODERATOR` | Rol adicional heredado de Trendy (moderación) |

Se conserva el nombre `ADMIN` para no migrar el enum de la base de datos. Por eso no hay
migración de renombrado.

## Cómo se aplica

- Sin `@Auth()` la operación es pública. Solo `register` y `login` lo son.
- `@Auth()` exige un JWT válido; si falta o no sirve, responde `UNAUTHENTICATED`.
- `@Auth(ValidRoles.ADMIN)` además exige el rol; si no lo tiene, responde `FORBIDDEN`.
- Un token deja de servir después de `logout` o si la cuenta se desactiva.

El endpoint REST `GET /api/health` también es público: lo usa Render y no expone datos.
La introspección del schema y Apollo Sandbox quedan activos para la revisión.

## Matriz: autenticación y cuenta propia (fase 1)

| Operación | Invitado | USER | MODERATOR | ADMIN |
| --- | :-: | :-: | :-: | :-: |
| `register` | Sí | Sí | Sí | Sí |
| `login` | Sí | Sí | Sí | Sí |
| `me` | No | Sí | Sí | Sí |
| `logout` | No | Sí | Sí | Sí |
| `updateMe` | No | Sí | Sí | Sí |
| `changePassword` | No | Sí | Sí | Sí |
| `changeEmail` | No | Sí | Sí | Sí |

## Matriz: usuarios y productos (fase 2)

Permisos previstos en el plan. Marcar como implementado en cada commit.

| Operación | Invitado | USER | MODERATOR | ADMIN | Estado |
| --- | :-: | :-: | :-: | :-: | --- |
| `users`, `user` | No | Sí | Sí | Sí | Implementado (B1) |
| `adminUsers`, `adminUser` | No | No | Sí | Sí | Implementado (B2) |
| `createUser` | No | No | No | Sí | Implementado (B3) |
| `updateUser`, `changeUserRoles` | No | No | No | Sí | Implementado (B4) |
| `deleteUser`, `setUserActive` | No | No | No | Sí | Implementado (B5) |
| `products`, `product`, `myProducts` | No | Sí | Sí | Sí | Implementado (B8) |
| `createProduct` | No | Sí | Sí | Sí | Implementado (B9) |
| `updateProduct`, `deleteProduct` | No | Solo dueño | Sí | Sí | Implementado (B9) |
| `Product.seller`, `Product.favoritesCount`, `User.products` | No | Sí | Sí | Sí | Implementado (B11) |
| `toggleFavorite`, `myFavorites` | No | Sí | Sí | Sí | Implementado (B10) |

## Matriz: transacciones, reseñas y moderación (fase 3)

| Operación | Invitado | USER | MODERATOR | ADMIN | Estado |
| --- | :-: | :-: | :-: | :-: | --- |
| `myTransactions`, `createTransaction` | No | Sí | Sí | Sí | Pendiente |
| `transaction` | No | Solo participantes | Solo participantes | Sí | Pendiente |
| `updateTransactionStatus`, `confirmMeetingPoint` | No | Según la regla del servicio | Según la regla del servicio | Según la regla del servicio | Pendiente |
| `adminTransactions` | No | No | No | Sí | Pendiente |
| `reviews`, `review`, `createReview` | No | Sí | Sí | Sí | Pendiente |
| `updateReview`, `deleteReview` | No | Solo autor | Solo autor | Sí | Pendiente |
| `requestVerification` | No | Sí | Sí | Sí | Pendiente |
| `pendingVerifications`, `resolveVerification` | No | No | Sí | Sí | Pendiente |
