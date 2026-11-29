import { registerEnumType } from '@nestjs/graphql';

/** Roles de la aplicación. ADMIN es el superadmin del enunciado. */
export enum ValidRoles {
  ADMIN = 'ADMIN',
  USER = 'USER',
  MODERATOR = 'MODERATOR',
}

registerEnumType(ValidRoles, {
  name: 'Role',
  description: 'Rol de un usuario.',
  valuesMap: {
    ADMIN: { description: 'Superadmin: gestiona usuarios y todo el contenido.' },
    USER: { description: 'Usuario regular.' },
    MODERATOR: { description: 'Revisa verificaciones y publicaciones.' },
  },
});
