# Nota de entrega: fase 1 (A) para B

## Qué quedó

NestJS 12 con Apollo code-first en `/graphql`, errores uniformes, JWT con logout, roles,
`register`, `login`, `me`, `logout`, `updateMe`, `changePassword`, `changeEmail`, seed de
usuarios, pruebas unitarias, CI y `render.yaml`.

## Cómo usar lo que ya está

```ts
@Query(() => UserType)
@Auth(ValidRoles.ADMIN, ValidRoles.MODERATOR) // sin roles: basta con estar autenticado
adminUser(@CurrentUser() current: User): Promise<User> { ... }
```

- **Resolvers:** se registran en `providers` de su módulo. El módulo debe importar
  `UserModule` para usar `@Auth()`, y se agrega en `imports` de `AppModule`.
- **Listas:** `class PaginatedPublicUsers extends Paginated(PublicUserType) {}` con
  `@ObjectType()`. Los args extienden `PaginationArgs` (`page`, `limit`, `skip`). El
  servicio devuelve `{ items, total, page, limit }`.
- **Errores:** lanzar las excepciones HTTP de Nest. 400 `BAD_USER_INPUT`, 401
  `UNAUTHENTICATED`, 403 `FORBIDDEN`, 404 `NOT_FOUND`, 409 `CONFLICT`.
- **Validación:** todo campo de un `@InputType` o `@ArgsType` necesita un decorador de
  class-validator; con `forbidNonWhitelisted`, un campo sin decorador se rechaza.
- **E2E:** aplicar en la app de pruebas el mismo
  `createValidationPipe()` y `GqlExceptionFilter` de `src/main.ts`.

## Antes de empezar la fase 2

1. `UserService` ya trae `findAll`, `findOneAdmin`, `adminUpdate`, `changeRoles`,
   `setActiveStatus`, `requestVerification` y la resolución de verificaciones.
2. **Falta `findPublicProfile`** (B1): depende de las entidades `Product` y `Review`. Se
   puede crear primero una versión sin reseñas.
3. **Cuidado en B1:** `findAll` busca por nombre y **por correo**. Para la lista pública,
   buscar solo por nombre; si no, se puede averiguar el correo de otras personas.
4. `findAll` recibe `page`, `limit` y `skip`: `PaginationArgs` ya los cumple.
5. `adminUpdate` no valida su entrada: eso va en `AdminUpdateUserInput`.
6. `PublicUserType` aparece en el schema por `orphanedTypes` en `graphql.config.ts`; se
   puede quitar cuando una query lo devuelva.
7. **B12:** un fragment `on PublicUser` no se puede expandir sobre `User`. `UserAdmin on
   User` no puede usar `...UserBasic` si `UserBasic` es `on PublicUser`; hay que definir
   una interfaz GraphQL común o dos fragments.
8. El plan menciona el campo `rating`; en el schema se llama `ratingAverage`.
9. Las migraciones de todas las tablas ya están; no hay que volver a crearlas. El seed de
   productos va en `src/seed/`, llamado desde `seed.ts` después de los usuarios.

## Diferencias frente al plan

- El código base es `back/` de TrendyGerencia, que tiene 11 migraciones (el plan menciona
  2). Se portaron todas y se agregó `CreateExtensions`.
- El registro no pide barrio: el DTO y la entidad `User` originales no lo tienen. La
  contraseña conserva la regla original (8 a 12 caracteres).
- Una contraseña actual incorrecta responde `BAD_USER_INPUT` (en REST era 403).
- `ping` se eliminó en A8 y no en A6: GraphQL no arranca sin al menos una query.
- El seed solo crea usuarios; productos, transacciones y reseñas faltan.
- Se conserva `ADMIN` como superadmin (sin migración de renombrado).

## Pendiente de la fase 1

- [ ] Invitar a B y C como colaboradores.
- [ ] PR de `feat/a-base-graphql` a `develop` con el check en verde.
- [ ] Proteger `main` y `develop`.
- [ ] Crear el Blueprint en Render, guardar `RENDER_DEPLOY_HOOK` y hacer el primer merge a
      `main`.
- [ ] Anotar la URL desplegada aquí y en el README.
