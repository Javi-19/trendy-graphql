import { Test } from '@nestjs/testing';
import {
  GraphQLSchemaBuilderModule,
  GraphQLSchemaFactory,
} from '@nestjs/graphql';
import {
  GraphQLEnumType,
  GraphQLInputObjectType,
  GraphQLObjectType,
  GraphQLSchema,
} from 'graphql';
import { AuthResolver } from '../auth/auth.resolver';
import { ProductResolver } from '../product/product.resolver';
import {
  PublicUserProductsResolver,
  UserProductsResolver,
} from '../product/user-products.resolver';
import { ReviewRelationsResolver } from '../review/review-relations.resolver';
import { ReviewResolver } from '../review/review.resolver';
import {
  PublicUserReviewsResolver,
  UserReviewsResolver,
} from '../review/user-reviews.resolver';
import { ProductTransactionsResolver } from '../transaction/product-transactions.resolver';
import { TransactionResolver } from '../transaction/transaction.resolver';
import { AdminUserResolver } from '../user/admin-user.resolver';
import { ModerationResolver } from '../user/moderation.resolver';
import { UserResolver } from '../user/user.resolver';

/** Resolvers que forman el schema. Agregar aquí cada resolver nuevo. */
const RESOLVERS = [
  AuthResolver,
  UserResolver,
  AdminUserResolver,
  ProductResolver,
  UserProductsResolver,
  PublicUserProductsResolver,
  TransactionResolver,
  ProductTransactionsResolver,
  ReviewResolver,
  ReviewRelationsResolver,
  UserReviewsResolver,
  PublicUserReviewsResolver,
  ModerationResolver,
];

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

  it('publica Product con sus enums y su ubicación', () => {
    const product = schema.getType('Product') as GraphQLObjectType;
    expect(fieldsOf(product)).toEqual(
      expect.arrayContaining([
        'id',
        'title',
        'price',
        'condition',
        'status',
        'location',
        'neighborhoodId',
        'photoUrl',
      ]),
    );
    expect(product.getFields().location.type.toString()).toBe('GeoPoint!');
    const enumValues = (name: string): string[] =>
      (schema.getType(name) as GraphQLEnumType).getValues().map((v) => v.name);
    expect(enumValues('ProductCondition')).toEqual(['NEW', 'LIKE_NEW', 'USED']);
    expect(enumValues('ProductStatus')).toEqual([
      'AVAILABLE',
      'RESERVED',
      'SOLD',
      'REMOVED',
    ]);
  });

  it('expone las queries del catálogo de productos', () => {
    const queries = schema.getQueryType()?.getFields() ?? {};
    expect(Object.keys(queries)).toEqual(
      expect.arrayContaining(['products', 'product', 'myProducts']),
    );
    expect(queries.products.args.map((arg) => arg.name).sort()).toEqual([
      'category',
      'condition',
      'limit',
      'maxPrice',
      'minPrice',
      'near',
      'neighborhoodId',
      'page',
      'search',
      'sort',
    ]);
    expect(queries.products.type.toString()).toBe('PaginatedProducts!');
    expect(queries.myProducts.args.map((arg) => arg.name).sort()).toEqual([
      'limit',
      'page',
    ]);
  });

  it('expone las mutations de productos con sus inputs', () => {
    const mutations = schema.getMutationType()?.getFields() ?? {};
    expect(mutations.createProduct.args[0].type.toString()).toBe(
      'CreateProductInput!',
    );
    expect(mutations.updateProduct.args.map((arg) => arg.name).sort()).toEqual([
      'id',
      'input',
    ]);
    expect(mutations.deleteProduct.type.toString()).toBe('Boolean!');
  });

  it('UpdateProductInput tiene todos los campos opcionales', () => {
    const input = schema.getType(
      'UpdateProductInput',
    ) as GraphQLInputObjectType;
    const required = Object.values(input.getFields())
      .filter((field) => field.type.toString().endsWith('!'))
      .map((field) => field.name);
    expect(required).toEqual([]);
  });

  it('ProductSort y distanceKm quedan en el schema', () => {
    const sort = schema.getType('ProductSort') as GraphQLEnumType;
    expect(sort.getValues().map((v) => v.name)).toEqual([
      'RECENT',
      'PRICE_ASC',
      'PRICE_DESC',
      'DISTANCE',
      'POPULAR',
    ]);
    expect(fieldsOf(schema.getType('Product') as GraphQLObjectType)).toContain(
      'distanceKm',
    );
  });

  it('users recibe paginación y búsqueda', () => {
    const users = schema.getQueryType()?.getFields().users;
    expect(users?.args.map((arg) => arg.name).sort()).toEqual([
      'limit',
      'page',
      'search',
    ]);
  });

  it('User y PublicUser implementan UserProfile, así un fragment sirve para ambos', () => {
    const profile = schema.getType('UserProfile');
    expect(fieldsOf(profile as GraphQLObjectType)).toEqual(
      expect.arrayContaining(['id', 'fullName', 'avatar', 'ratingAverage']),
    );
    for (const name of ['User', 'PublicUser']) {
      const type = schema.getType(name) as GraphQLObjectType;
      expect(type.getInterfaces().map((i) => i.name)).toContain('UserProfile');
    }
  });

  it('expone las operaciones del módulo 2 y de moderación', () => {
    expect(fieldsOf(schema.getQueryType())).toEqual(
      expect.arrayContaining([
        'myTransactions',
        'transaction',
        'adminTransactions',
        'reviews',
        'review',
        'pendingVerifications',
      ]),
    );
    expect(fieldsOf(schema.getMutationType())).toEqual(
      expect.arrayContaining([
        'createTransaction',
        'updateTransactionStatus',
        'confirmMeetingPoint',
        'createReview',
        'updateReview',
        'deleteReview',
        'requestVerification',
        'resolveVerification',
      ]),
    );
  });

  it('relaciona productos, transacciones, reseñas y usuarios', () => {
    const fieldType = (type: string, field: string): string | undefined =>
      (schema.getType(type) as GraphQLObjectType)
        .getFields()
        [field]?.type.toString();

    expect(fieldType('Product', 'transactions')).toBe('[Transaction!]!');
    expect(fieldType('Transaction', 'product')).toBe('Product!');
    expect(fieldType('Transaction', 'buyer')).toBe('PublicUser!');
    expect(fieldType('Transaction', 'seller')).toBe('PublicUser!');
    expect(fieldType('Transaction', 'reviews')).toBe('[Review!]!');
    expect(fieldType('Review', 'transaction')).toBe('Transaction');
    expect(fieldType('Review', 'reviewer')).toBe('PublicUser!');
    expect(fieldType('Review', 'reviewed')).toBe('PublicUser!');
    expect(fieldType('User', 'reviewsReceived')).toBe('PaginatedReviews!');
    expect(fieldType('PublicUser', 'reviewsReceived')).toBe(
      'PaginatedReviews!',
    );
  });

  it('publica TransactionStatus con sus cuatro estados', () => {
    const values = (schema.getType('TransactionStatus') as GraphQLEnumType)
      .getValues()
      .map((v) => v.name);
    expect(values).toEqual([
      'PENDING',
      'AGREED_POINT',
      'COMPLETED',
      'CANCELLED',
    ]);
  });
});
