import { HttpAdapterHost } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DefinitionNode,
  FragmentDefinitionNode,
  OperationDefinitionNode,
  parse,
  print,
  visit,
} from 'graphql';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { GqlExceptionFilter } from '../../src/common/errors/gql-exception.filter';
import { createValidationPipe } from '../../src/common/errors/validation-error';
import { ValidRoles } from '../../src/user/enums/valid-roles.enum';

/** Respuesta de GraphQL: `data` y, si falló algo, `errors`. */
export interface GqlResponse<T = Record<string, any>> {
  data?: T | null;
  errors?: {
    message: string;
    extensions?: { code?: string; fields?: { field: string }[] };
  }[];
}

const DOCS_DIR = join(__dirname, '..', '..', 'docs', 'graphql');
const FRAGMENTS_FILE = 'fragments.graphql';

/**
 * Crea la app igual que main.ts (mismo pipe de validación y mismo filtro de
 * excepciones), para que los errores sean los que ve un cliente real.
 */
export async function createTestApp(): Promise<NestExpressApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  app.useBodyParser('json', { limit: '1mb' });
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(
    new GqlExceptionFilter(app.get(HttpAdapterHost).httpAdapter),
  );
  await app.init();
  return app;
}

/** Ejecuta una operación con POST /graphql y devuelve el cuerpo. */
export async function gql<T = Record<string, any>>(
  app: NestExpressApplication,
  query: string,
  variables: Record<string, unknown> = {},
  token?: string,
): Promise<GqlResponse<T>> {
  const req = request(app.getHttpServer()).post('/graphql');
  if (token) {
    req.set('Authorization', `Bearer ${token}`);
  }
  const { body } = await req.send({ query, variables });
  return body as GqlResponse<T>;
}

/**
 * Lee una operación de docs/graphql y le agrega los fragments que usa, para
 * que las pruebas ejecuten exactamente lo que documenta el proyecto.
 *
 * @param file Archivo de operaciones, p. ej. `productos.graphql`.
 * @param name Nombre de la operación, p. ej. `CreateProduct`.
 */
export function loadOperation(file: string, name: string): string {
  const read = (f: string): readonly DefinitionNode[] =>
    parse(readFileSync(join(DOCS_DIR, f), 'utf8')).definitions;

  const operation = read(file).find(
    (d): d is OperationDefinitionNode =>
      d.kind === 'OperationDefinition' && d.name?.value === name,
  );
  if (!operation) {
    throw new Error(`No existe la operación ${name} en docs/graphql/${file}`);
  }

  const fragments = new Map(
    read(FRAGMENTS_FILE)
      .filter(
        (d): d is FragmentDefinitionNode => d.kind === 'FragmentDefinition',
      )
      .map((d) => [d.name.value, d]),
  );
  const needed = new Map<string, FragmentDefinitionNode>();
  const collect = (node: DefinitionNode): void => {
    visit(node, {
      FragmentSpread(spread) {
        const fragment = fragments.get(spread.name.value);
        if (!fragment) {
          throw new Error(`Falta el fragment ${spread.name.value}`);
        }
        if (!needed.has(fragment.name.value)) {
          needed.set(fragment.name.value, fragment);
          collect(fragment);
        }
      },
    });
  };
  collect(operation);

  return [operation, ...needed.values()].map((d) => print(d)).join('\n\n');
}

/** Código de error (`extensions.code`) de la primera falla, si hay. */
export const errorCode = (res: GqlResponse): string | undefined =>
  res.errors?.[0]?.extensions?.code;

/** Cuenta de prueba ya registrada. */
export interface TestUser {
  id: string;
  email: string;
  token: string;
}

/** Correo único por ejecución; todos terminan en @trendy.test. */
export const uniqueEmail = (tag: string): string =>
  `e2e-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@trendy.test`;

/** Registra una cuenta USER con la operación documentada `Register`. */
export async function registerUser(
  app: NestExpressApplication,
  tag: string,
  fullName = 'Usuario Prueba',
): Promise<TestUser> {
  const email = uniqueEmail(tag);
  const res = await gql(app, loadOperation('auth.graphql', 'Register'), {
    input: { email, fullName, password: 'Trendy123' },
  });
  const { token, user } = res.data!.register;
  return { id: user.id, email, token };
}

/** Da roles a una cuenta directamente en la base (no hay otra forma de crear el primer ADMIN). */
export async function grantRoles(
  app: NestExpressApplication,
  userId: string,
  roles: ValidRoles[],
): Promise<void> {
  await app
    .get(DataSource)
    .getRepository('User')
    .update({ id: userId }, { role: roles });
}

/**
 * Borra las cuentas de prueba (y en cascada sus productos y favoritos).
 *
 * Las transacciones tienen `ON DELETE RESTRICT`: primero se borran las reseñas
 * y las transacciones en las que participan las cuentas de prueba.
 */
export async function cleanupTestUsers(
  app: NestExpressApplication,
): Promise<void> {
  const testUsers = `SELECT id FROM "user" WHERE email LIKE 'e2e-%@trendy.test'`;
  const dataSource = app.get(DataSource);
  await dataSource.query(
    `DELETE FROM "review" WHERE "reviewerId" IN (${testUsers}) OR "targetUserId" IN (${testUsers})`,
  );
  await dataSource.query(
    `DELETE FROM "transaction" WHERE "buyerId" IN (${testUsers}) OR "sellerId" IN (${testUsers})`,
  );
  await dataSource.query(
    `DELETE FROM "user" WHERE email LIKE 'e2e-%@trendy.test'`,
  );
}
