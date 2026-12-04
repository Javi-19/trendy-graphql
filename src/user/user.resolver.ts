import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { IdArgs } from '../common/args/id.args';
import { IPaginated } from '../common/types/paginated.type';
import { UsersArgs } from './args/users.args';
import { User } from './entities/user.entity';
import { ChangeEmailInput } from './inputs/change-email.input';
import { ChangePasswordInput } from './inputs/change-password.input';
import { UpdateMeInput } from './inputs/update-me.input';
import { PaginatedPublicUsersType } from './types/paginated-users.type';
import { PublicUserType } from './types/public-user.type';
import { UserType } from './types/user.type';
import { UserService } from './user.service';

/**
 * Operaciones de cualquier usuario autenticado: ver a los demás usuarios y
 * gestionar su propia cuenta.
 */
@Resolver(() => UserType)
export class UserResolver {
  constructor(private readonly userService: UserService) {}

  @Query(() => PaginatedPublicUsersType, {
    description:
      'Lista paginada de usuarios activos con sus datos públicos (sin correo ni roles). Busca solo por nombre.',
  })
  @Auth()
  users(@Args() args: UsersArgs): Promise<IPaginated<User>> {
    return this.userService.findAllPublic(args);
  }

  @Query(() => PublicUserType, {
    description:
      'Perfil público de un usuario activo. NOT_FOUND si no existe o está desactivado.',
  })
  @Auth()
  user(@Args() { id }: IdArgs): Promise<User> {
    return this.userService.findPublicProfile(id);
  }

  @Mutation(() => UserType, { description: 'Actualiza el propio perfil.' })
  @Auth()
  updateMe(
    @CurrentUser() user: User,
    @Args('input') input: UpdateMeInput,
  ): Promise<User> {
    return this.userService.updateMe(user, input);
  }

  @Mutation(() => Boolean, {
    description:
      'Cambia la contraseña. BAD_USER_INPUT si la actual es incorrecta o la nueva es igual.',
  })
  @Auth()
  changePassword(
    @CurrentUser() user: User,
    @Args('input') input: ChangePasswordInput,
  ): Promise<boolean> {
    return this.userService.changePassword(user, input);
  }

  @Mutation(() => UserType, {
    description:
      'Cambia el correo. BAD_USER_INPUT si la contraseña es incorrecta; CONFLICT si el correo está en uso.',
  })
  @Auth()
  changeEmail(
    @CurrentUser() user: User,
    @Args('input') input: ChangeEmailInput,
  ): Promise<User> {
    return this.userService.changeEmail(user, input);
  }
}
