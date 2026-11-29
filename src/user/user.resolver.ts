import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from './entities/user.entity';
import { ChangeEmailInput } from './inputs/change-email.input';
import { ChangePasswordInput } from './inputs/change-password.input';
import { UpdateMeInput } from './inputs/update-me.input';
import { UserType } from './types/user.type';
import { UserService } from './user.service';

/** Operaciones del usuario autenticado sobre su propia cuenta. */
@Resolver(() => UserType)
export class UserResolver {
  constructor(private readonly userService: UserService) {}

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
