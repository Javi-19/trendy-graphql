import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { typeOrmConfig } from './database/typeorm.config';
import { LoadersModule } from './common/loaders/loaders.module';
import { LoadersService } from './common/loaders/loaders.service';
import { createContext, graphqlConfig } from './graphql/graphql.config';
import { HealthController } from './health.controller';
import { ProductModule } from './product/product.module';
import { ReviewModule } from './review/review.module';
import { TransactionModule } from './transaction/transaction.module';
import { UserModule } from './user/user.module';

/** Módulo raíz de la aplicación. */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: typeOrmConfig,
    }),
    LoadersModule,
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      imports: [LoadersModule],
      inject: [LoadersService],
      useFactory: (loadersService: LoadersService) => ({
        ...graphqlConfig,
        context: createContext(loadersService),
      }),
    }),
    UserModule,
    AuthModule,
    ProductModule,
    TransactionModule,
    ReviewModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
