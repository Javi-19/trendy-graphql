import { User } from '../entities/user.entity';
import { ValidRoles } from '../enums/valid-roles.enum';
import { VerificationStatus } from '../enums/verification-status';

/**
 * Contratos de entrada de UserService. Las clases @InputType y @ArgsType los
 * cumplen, de modo que el servicio no depende de la capa GraphQL.
 */
export interface RegisterData {
  email: string;
  password: string;
  fullName: string;
}

/** Cuenta creada por el superadmin, con sus roles. */
export interface CreateUserData extends RegisterData {
  roles: ValidRoles[];
}

export interface LoginData {
  email: string;
  password: string;
}

export interface AuthResult {
  token: string;
  user: User;
}

export interface UpdateProfileData {
  fullName?: string;
  info?: string | null;
  photoUrl?: string | null;
  avatar?: string | null;
}

export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
}

export interface ChangeEmailData {
  currentPassword: string;
  newEmail: string;
}

export interface PageData {
  page: number;
  limit: number;
  skip: number;
}

export interface UserFilters extends PageData {
  role?: ValidRoles;
  isActive?: boolean;
  verificationStatus?: VerificationStatus;
  search?: string;
  /** Busca solo en el nombre; por defecto busca en el nombre y el correo. */
  searchNameOnly?: boolean;
}

/** Filtros de la lista pública de usuarios. */
export interface PublicUserFilters extends PageData {
  search?: string;
}

export interface UserSort {
  by: 'createdAt' | 'updatedAt' | 'verificationRequestedAt';
  direction: 'ASC' | 'DESC';
  nulls?: 'NULLS FIRST' | 'NULLS LAST';
}

export type AdminUpdateData = Partial<
  Pick<User, 'email' | 'fullName' | 'info' | 'photoUrl'>
>;

export interface VerificationDecision {
  approved: boolean;
  reason?: string;
}
