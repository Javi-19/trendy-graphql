import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { IdArgs } from '../common/args/id.args';
import { IPaginated } from '../common/types/paginated.type';
import { AdminUsersArgs } from './args/admin-users.args';
import { ChangeUserRolesArgs } from './args/change-user-roles.args';
import { SetUserActiveArgs } from './args/set-user-active.args';
import { UpdateUserArgs } from './args/update-user.args';
import { User } from './entities/user.entity';
import { ValidRoles } from './enums/valid-roles.enum';
import { CreateUserInput } from './inputs/create-user.input';
import { PaginatedUsersType } from './types/paginated-users.type';
import { UserType } from './types/user.type';
import { UserService } from './user.service';

/**
 * Administración de usuarios. Las consultas son para ADMIN (superadmin) y
 * MODERATOR; los cambios, solo para ADMIN. `@Auth()` va en cada método para
 * que cada operación declare sus roles.
 */
@Resolver(() => UserType)
export class AdminUserResolver {
  constructor(private readonly userService: UserService) {}

  @Query(() => PaginatedUsersType, {
    description:
      'Lista paginada de todas las cuentas con su perfil completo (correo, roles, estado). Filtra por rol, estado activo, verificación y texto en el correo o el nombre. Solo ADMIN y MODERATOR.',
  })
  @Auth(ValidRoles.ADMIN, ValidRoles.MODERATOR)
  adminUsers(@Args() args: AdminUsersArgs): Promise<IPaginated<User>> {
    return this.userService.findAll(args);
  }

  @Query(() => UserType, {
    description:
      'Perfil completo de cualquier cuenta, incluso desactivada. NOT_FOUND si no existe. Solo ADMIN y MODERATOR.',
  })
  @Auth(ValidRoles.ADMIN, ValidRoles.MODERATOR)
  adminUser(@Args() { id }: IdArgs): Promise<User> {
    return this.userService.findOneAdmin(id);
  }

  @Mutation(() => UserType, {
    description:
      'Crea una cuenta activa con los roles indicados. CONFLICT si el correo ya está registrado. Solo ADMIN.',
  })
  @Auth(ValidRoles.ADMIN)
  createUser(@Args('input') input: CreateUserInput): Promise<User> {
    return this.userService.createByAdmin(input);
  }

  @Mutation(() => UserType, {
    description:
      'Edita el nombre, la presentación, la foto o el correo de una cuenta. NOT_FOUND si no existe; CONFLICT si el correo está en uso. Solo ADMIN.',
  })
  @Auth(ValidRoles.ADMIN)
  updateUser(@Args() { id, input }: UpdateUserArgs): Promise<User> {
    return this.userService.adminUpdate(id, input);
  }

  @Mutation(() => UserType, {
    description:
      'Reemplaza los roles de una cuenta. FORBIDDEN si el ADMIN intenta quitarse su propio rol de ADMIN. Solo ADMIN.',
  })
  @Auth(ValidRoles.ADMIN)
  changeUserRoles(
    @CurrentUser() admin: User,
    @Args() { id, roles }: ChangeUserRolesArgs,
  ): Promise<User> {
    return this.userService.changeRoles(admin, id, roles);
  }

  @Mutation(() => UserType, {
    description:
      'Activa o desactiva una cuenta. Desactivarla invalida todos sus tokens. FORBIDDEN si el ADMIN se desactiva a sí mismo. Solo ADMIN.',
  })
  @Auth(ValidRoles.ADMIN)
  setUserActive(
    @CurrentUser() admin: User,
    @Args() { id, isActive }: SetUserActiveArgs,
  ): Promise<User> {
    return this.userService.setActiveStatus(admin, id, isActive);
  }

  @Mutation(() => Boolean, {
    description:
      'Elimina una cuenta de forma lógica: queda desactivada y sus productos, transacciones y reseñas se conservan. NOT_FOUND si no existe; FORBIDDEN si el ADMIN se elimina a sí mismo. Solo ADMIN.',
  })
  @Auth(ValidRoles.ADMIN)
  async deleteUser(
    @CurrentUser() admin: User,
    @Args() { id }: IdArgs,
  ): Promise<boolean> {
    await this.userService.remove(admin, id);
    return true;
  }
}
