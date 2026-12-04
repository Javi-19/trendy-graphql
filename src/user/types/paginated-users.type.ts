import { ObjectType } from '@nestjs/graphql';
import { Paginated } from '../../common/types/paginated.type';
import { PublicUserType } from './public-user.type';
import { UserType } from './user.type';

/** Página de usuarios con solo sus datos públicos. */
@ObjectType('PaginatedPublicUsers', {
  description: 'Página de usuarios con sus datos públicos.',
})
export class PaginatedPublicUsersType extends Paginated(PublicUserType) {}

/** Página de usuarios con su perfil completo, para administración. */
@ObjectType('PaginatedUsers', {
  description: 'Página de usuarios con su perfil completo (administración).',
})
export class PaginatedUsersType extends Paginated(UserType) {}
