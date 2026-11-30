import { Test } from '@nestjs/testing';
import {
  GraphQLSchemaBuilderModule,
  GraphQLSchemaFactory,
} from '@nestjs/graphql';
import {
  GraphQLInputObjectType,
  GraphQLObjectType,
  GraphQLSchema,
} from 'graphql';
import { AuthResolver } from '../auth/auth.resolver';
import { AdminUserResolver } from '../user/admin-user.resolver';
import { UserResolver } from '../user/user.resolver';

/** Resolvers que forman el schema. Agregar aquí cada resolver nuevo. */
const RESOLVERS = [AuthResolver, UserResolver, AdminUserResolver];

/**
 * Construye el schema code-first igual que lo hace Apollo al arrancar, sin
 * base de datos. Falla si un tipo, argumento o campo está mal declarado.
 */
describe('Schema GraphQL', () => {
  let schema: GraphQLSchema;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [GraphQLSchemaBuilderModule],
    }).compile();
    const factory = moduleRef.get(GraphQLSchemaFactory);
    schema = await factory.create(RESOLVERS);
  });

  const fieldsOf = (type: GraphQLObjectType | null | undefined): string[] =>
    Object.keys(type?.getFields() ?? {});

  it('expone las queries de usuarios', () => {
    expect(fieldsOf(schema.getQueryType())).toEqual(
      expect.arrayContaining(['me', 'users', 'user']),
    );
  });

  it('PublicUser no expone correo, roles ni datos de la cuenta', () => {
    const publicUser = schema.getType('PublicUser') as GraphQLObjectType;
    const fields = fieldsOf(publicUser);
    for (const hidden of [
      'email',
      'role',
      'isActive',
      'password',
      'tokenVersion',
    ]) {
      expect(fields).not.toContain(hidden);
    }
  });

  it('expone las consultas administrativas', () => {
    expect(fieldsOf(schema.getQueryType())).toEqual(
      expect.arrayContaining(['adminUsers', 'adminUser']),
    );
    const adminUsers = schema.getQueryType()?.getFields().adminUsers;
    expect(adminUsers?.args.map((arg) => arg.name).sort()).toEqual([
      'isActive',
      'limit',
      'page',
      'role',
      'search',
      'verificationStatus',
    ]);
  });

  it('expone createUser solo como mutation con CreateUserInput', () => {
    const createUser = schema.getMutationType()?.getFields().createUser;
    expect(createUser?.args[0]?.type.toString()).toBe('CreateUserInput!');
  });

  it('AdminUpdateUserInput no permite editar roles, estado ni contraseña', () => {
    const input = schema.getType(
      'AdminUpdateUserInput',
    ) as GraphQLInputObjectType;
    expect(Object.keys(input.getFields()).sort()).toEqual([
      'email',
      'fullName',
      'info',
      'photoUrl',
    ]);
  });

  it('users recibe paginación y búsqueda', () => {
    const users = schema.getQueryType()?.getFields().users;
    expect(users?.args.map((arg) => arg.name).sort()).toEqual([
      'limit',
      'page',
      'search',
    ]);
  });
});
