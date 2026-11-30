import { ObjectType } from '@nestjs/graphql';
import { Paginated } from '../../common/types/paginated.type';
import { PublicUserType } from './public-user.type';

/** Página de usuarios con solo sus datos públicos. */
@ObjectType('PaginatedPublicUsers', {
  description: 'Página de usuarios con sus datos públicos.',
})
export class PaginatedPublicUsersType extends Paginated(PublicUserType) {}
