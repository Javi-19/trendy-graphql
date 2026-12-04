import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PaginationArgs } from '../common/args/pagination.args';
import { IPaginated } from '../common/types/paginated.type';
import { ResolveVerificationArgs } from './args/resolve-verification.args';
import { User } from './entities/user.entity';
import { ValidRoles } from './enums/valid-roles.enum';
import { PaginatedUsersType } from './types/paginated-users.type';
import { UserType } from './types/user.type';
import { UserService } from './user.service';

/**
 * Moderación: verificación de identidad. Cualquier usuario autenticado pide
 * la verificación; MODERATOR y ADMIN revisan las solicitudes.
 */
@Resolver(() => UserType)
export class ModerationResolver {
  constructor(private readonly userService: UserService) {}

  @Mutation(() => UserType, {
    description:
      'Pide la verificación de mi identidad; mi estado pasa a PENDING. CONFLICT si ya está en revisión o verificada.',
  })
  @Auth()
  requestVerification(@CurrentUser() user: User): Promise<User> {
    return this.userService.requestVerification(user);
  }

  @Query(() => PaginatedUsersType, {
    description:
      'Solicitudes de verificación pendientes, de la más antigua a la más reciente. Solo MODERATOR y ADMIN.',
  })
  @Auth(ValidRoles.MODERATOR, ValidRoles.ADMIN)
  pendingVerifications(
    @Args() pagination: PaginationArgs,
  ): Promise<IPaginated<User>> {
    return this.userService.findPendingVerifications(pagination);
  }

  @Mutation(() => UserType, {
    description:
      'Aprueba (VERIFIED) o rechaza (REJECTED, con motivo obligatorio) una solicitud. FORBIDDEN si es la propia; CONFLICT si no está pendiente; NOT_FOUND si el usuario no existe. Solo MODERATOR y ADMIN.',
  })
  @Auth(ValidRoles.MODERATOR, ValidRoles.ADMIN)
  resolveVerification(
    @CurrentUser() moderator: User,
    @Args() { userId, input }: ResolveVerificationArgs,
  ): Promise<User> {
    return this.userService.resolveVerification(moderator, userId, input);
  }
}
