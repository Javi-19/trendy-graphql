# Trendy GraphQL

API GraphQL del marketplace de segunda mano Trendy. Es la migración de la API REST de
[TrendyGerencia](https://github.com/andresMC21/TrendyGerencia) (carpeta `back/`).

> README temporal. La versión completa se escribe en la fase 3.

## Ejecutar en local

Requiere Node 24.9 o superior y Docker.

```bash
cp .env.example .env        # en PowerShell: Copy-Item .env.example .env
npm ci
docker compose up -d
npm run migration:run
npm run seed
npm run start:dev
```

- Apollo Sandbox: <http://localhost:3000/graphql>
- Health check: <http://localhost:3000/api/health>

Para autenticarse, agregar el header `Authorization: Bearer <token>` con el token de `login`.

```graphql
mutation Login($input: LoginInput!) {
  login(input: $input) {
    token
    user {
      id
      email
      role
    }
  }
}
```

Variables: `{ "input": { "email": "admin@trendy.local", "password": "Admin1234" } }`

## Usuarios de prueba

Son datos de demostración, creados por `npm run seed`.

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
