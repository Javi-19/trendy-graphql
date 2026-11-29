import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { typeOrmConfig } from './database/typeorm.config';
import { graphqlConfig } from './graphql/graphql.config';
import { HealthController } from './health.controller';
import { PingResolver } from './ping.resolver';
import { UserModule } from './user/user.module';

/** Módulo raíz de la aplicación. */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: typeOrmConfig,
    }),
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      ...graphqlConfig,
    }),
    UserModule,
    AuthModule,
  ],
  controllers: [HealthController],
  providers: [PingResolver],
})
export class AppModule {}
