import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { User } from '../user/entities/user.entity';
import { UserType } from '../user/types/user.type';
import { AuthResult } from '../user/interfaces/user-service.interfaces';
import { UserService } from '../user/user.service';
import { Auth } from './decorators/auth.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { LoginInput } from './inputs/login.input';
import { RegisterInput } from './inputs/register.input';
import { AuthPayload } from './types/auth-payload.type';

/** Registro y sesión. `register` y `login` son las únicas operaciones sin JWT. */
@Resolver()
export class AuthResolver {
  constructor(private readonly userService: UserService) {}

  @Mutation(() => AuthPayload, {
    description:
      'Crea una cuenta USER y devuelve su token. CONFLICT si el correo ya existe.',
  })
  register(@Args('input') input: RegisterInput): Promise<AuthResult> {
    return this.userService.create(input);
  }

  @Mutation(() => AuthPayload, {
    description:
      'Inicia sesión. UNAUTHENTICATED si las credenciales no son válidas.',
  })
  login(@Args('input') input: LoginInput): Promise<AuthResult> {
    return this.userService.login(input);
  }

  @Query(() => UserType, { description: 'Perfil del usuario autenticado.' })
  @Auth()
  me(@CurrentUser() user: User): User {
    return user;
  }

  @Mutation(() => Boolean, {
    description:
      'Cierra la sesión. Después del logout el token usado (y cualquier otro emitido antes) deja de servir.',
  })
  @Auth()
  logout(@CurrentUser() user: User): Promise<boolean> {
    return this.userService.logout(user);
  }
}
