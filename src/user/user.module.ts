import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { AdminUserResolver } from './admin-user.resolver';
import { ModerationResolver } from './moderation.resolver';
import { JwtStrategy } from './strategies/jwt.strategy';
import { UserResolver } from './user.resolver';
import { UserService } from './user.service';

type ExpiresIn = NonNullable<JwtModuleOptions['signOptions']>['expiresIn'];

/** Usuarios y autenticación JWT. */
@Module({
  imports: [
    TypeOrmModule.forFeature([User]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService): JwtModuleOptions => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: (config.get<string>('JWT_EXPIRES_IN') ??
            '1h') as ExpiresIn,
        },
      }),
    }),
  ],
  providers: [
    JwtStrategy,
    UserService,
    UserResolver,
    AdminUserResolver,
    ModerationResolver,
  ],
  // Otros módulos importan UserModule para poder usar @Auth().
  exports: [TypeOrmModule, PassportModule, JwtModule, JwtStrategy, UserService],
})
export class UserModule {}
