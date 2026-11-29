import { Module } from '@nestjs/common';
import { UserModule } from '../user/user.module';
import { AuthResolver } from './auth.resolver';

/** Operaciones de autenticación. */
@Module({
  imports: [UserModule],
  providers: [AuthResolver],
})
export class AuthModule {}
