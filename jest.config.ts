import type { Config } from 'jest';
import { pathsToModuleNameMapper } from 'ts-jest';
import * as ts from 'typescript';

// Path aliases (e.g. the ones added by `nest g library`) live in tsconfig.json,
// so they are read from there instead of being duplicated here.
const { config: tsconfig } = ts.readConfigFile(
  './tsconfig.json',
  ts.sys.readFile,
);
const paths = tsconfig?.compilerOptions?.paths ?? {};

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  moduleNameMapper: pathsToModuleNameMapper(paths, { prefix: '<rootDir>/' }),
  collectCoverageFrom: [
    'src/**/*.(t|j)s',
    '!src/main.ts',
    '!src/**/*.module.ts',
    '!src/database/data-source.ts',
    '!src/seed/seed.ts',
    // Se prueban contra la base de datos real (migraciones y seed en local y CI).
    '!src/seed/seed-users.ts',
    '!src/seed/seed-products.ts',
    '!src/seed/seed-transactions.ts',
    '!src/database/migrations/**',
    // Declaraciones del schema GraphQL, sin lógica propia.
    '!src/**/*.type.ts',
    '!src/graphql/graphql.config.ts',
    'libs/**/*.(t|j)s',
    'apps/**/*.(t|j)s',
  ],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
  coverageDirectory: './coverage',
  testEnvironment: 'node',
};

export default config;
