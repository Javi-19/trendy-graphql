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
| `myTransactions` | No | Sí (las propias) | Sí (las propias) | Sí (las propias) | Implementado (C2) |
| `transaction` | No | Solo participantes | Solo participantes | Sí | Implementado (C2) |
| `adminTransactions` | No | No | No | Sí | Implementado (C2) |
| `createTransaction` | No | Sí, salvo su propio producto | Sí, salvo su propio producto | Sí, salvo su propio producto | Implementado (C3) |
| `updateTransactionStatus` | No | Solo participantes | Solo participantes | Sí | Implementado (C3) |
| `confirmMeetingPoint` | No | Solo participantes | Solo participantes | Solo participantes | Implementado (C3) |
| `Product.transactions` | No | Solo dueño (otros: `[]`) | Solo dueño (otros: `[]`) | Sí | Implementado (C4) |
| `Transaction.product`, `buyer`, `seller`, `reviews` | No | Quien ve la transacción | Quien ve la transacción | Sí | Implementado (C4, C7) |
| `reviews`, `review` | No | Sí | Sí | Sí | Implementado (C6) |
| `createReview` | No | Solo participantes de una transacción completada | Ídem | Ídem | Implementado (C6) |
| `updateReview`, `deleteReview` | No | Solo autor | Solo autor | Sí | Implementado (C6) |
| `Review.transaction` | No | Solo participantes (otros: `null`) | Solo participantes (otros: `null`) | Sí | Implementado (C7) |
| `Review.reviewer`, `Review.reviewed`, `User.reviewsReceived` | No | Sí | Sí | Sí | Implementado (C7) |
| `requestVerification` | No | Sí | Sí | Sí | Implementado (C8) |
| `pendingVerifications`, `resolveVerification` | No | No | Sí | Sí | Implementado (C8) |

### Reglas de negocio que no dependen solo del rol

- **Transacciones:** nadie compra su propio producto (`FORBIDDEN`), y un producto
  reservado o vendido no se puede comprar (`CONFLICT`). Las transiciones válidas son
  `PENDING → CANCELLED`, `AGREED_POINT → COMPLETED` y `AGREED_POINT → CANCELLED`; a
  `AGREED_POINT` solo se llega con `confirmMeetingPoint`. Cualquier otra responde
  `BAD_USER_INPUT`. Completar deja el producto `SOLD`; cancelar lo devuelve a
  `AVAILABLE`.
- **Punto de encuentro:** lo confirma el comprador o el vendedor (ni siquiera el ADMIN,
  porque es un acuerdo entre ellos), con una fecha futura.
- **Reseñas:** solo sobre transacciones `COMPLETED`, una por participante y transacción
  (`CONFLICT` si se repite). Cada cambio recalcula `ratingAverage` y `reviewsCount` del
  usuario reseñado.
- **Verificación:** nadie resuelve su propia solicitud (`FORBIDDEN`), y al rechazar el
  motivo es obligatorio (`BAD_USER_INPUT`).
