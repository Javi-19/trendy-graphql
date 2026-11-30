import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcrypt';
import { In, Repository } from 'typeorm';
import { IPaginated } from '../common/types/paginated.type';
import { User } from './entities/user.entity';
import { ValidRoles } from './enums/valid-roles.enum';
import { VerificationStatus } from './enums/verification-status';
import { JwtPayload } from './interfaces/jwt.interface';
import {
  AdminUpdateData,
  AuthResult,
  ChangeEmailData,
  ChangePasswordData,
  CreateUserData,
  LoginData,
  PageData,
  PublicUserFilters,
  RegisterData,
  UpdateProfileData,
  UserFilters,
  UserSort,
  VerificationDecision,
} from './interfaces/user-service.interfaces';

const BCRYPT_ROUNDS = 10;

const EMAIL_ALREADY_REGISTERED = 'User is already registered. Try to login';

/** Mientras la verificación esté en alguno de estos estados, el nombre no se puede cambiar. */
const NAME_LOCKED_STATUSES: VerificationStatus[] = [
  VerificationStatus.VERIFIED,
  VerificationStatus.PENDING,
];

/** Reglas de negocio de usuarios, portadas del UserService de Trendy REST. */
@Injectable()
export class UserService {
  private readonly logger = new Logger('UserService');

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
  ) {}

  // ---------------------------------------------------------------------------
  // Auth
  // ---------------------------------------------------------------------------

  /**
   * HU-01 · Crear una cuenta.
   *
   * - Datos válidos y correo único → cuenta USER activa y JWT (201).
   * - Correo ya registrado → 409, sin crear un segundo registro.
   * - El rol, el estado activo y la verificación los fija el servidor; nunca
   *   se toman del cuerpo de la petición.
   */
  async create(registerDto: RegisterData): Promise<AuthResult> {
    const email = registerDto.email.toLowerCase().trim();
    const fullName = registerDto.fullName.trim();

    const alreadyRegistered = await this.userRepository.exists({
      where: { email },
    });

    if (alreadyRegistered) {
      throw new ConflictException(EMAIL_ALREADY_REGISTERED);
    }

    try {
      const user = this.userRepository.create({
        email,
        fullName,
        password: await this.encryptPassword(registerDto.password),
        role: [ValidRoles.USER],
        isActive: true,
        verificationStatus: VerificationStatus.UNVERIFIED,
      });

      const saved = await this.userRepository.save(user);
      delete saved.password;

      return {
        user: saved,
        token: this.getJwtToken({
          id: saved.id,
          email: saved.email,
          tokenVersion: saved.tokenVersion ?? 0,
        }),
      };
    } catch (error) {
      // La restricción UNIQUE de la base de datos cubre el caso de dos
      // registros simultáneos con el mismo correo (código 23505 → 409).
      this.handleException(error, EMAIL_ALREADY_REGISTERED);
    }
  }

  async login(loginDto: LoginData): Promise<AuthResult> {
    const { email, password } = loginDto;

    const user = await this.userRepository.findOne({
      where: { email },
      select: {
        id: true,
        email: true,
        password: true,
        isActive: true,
        tokenVersion: true,
      },
    });

    const passwordMatches = user?.password
      ? await bcrypt.compare(password, user.password)
      : false;

    // Un único mensaje para email inexistente, contraseña errónea o cuenta
    // desactivada: no revela cuál de los tres falló.
    if (!user || !user.isActive || !passwordMatches) {
      throw new UnauthorizedException('Email or password incorrect');
    }

    return {
      user: await this.getUserOrFail(user.id),
      token: this.getJwtToken({
        id: user.id,
        email: user.email,
        tokenVersion: user.tokenVersion,
      }),
    };
  }

  /** Sube tokenVersion: todos los tokens emitidos antes dejan de servir. */
  async logout(user: User): Promise<boolean> {
    await this.userRepository.increment({ id: user.id }, 'tokenVersion', 1);
    return true;
  }

  // ---------------------------------------------------------------------------
  // Usuario autenticado
  // ---------------------------------------------------------------------------

  async updateMe(user: User, data: UpdateProfileData): Promise<User> {
    // Los campos opcionales ausentes llegan como undefined: se descartan.
    const updateUserDto: UpdateProfileData = Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== undefined),
    );
    const currentUser = await this.getUserOrFail(user.id);
    const changesName =
      updateUserDto.fullName !== undefined &&
      updateUserDto.fullName !== currentUser.fullName;

    if (
      changesName &&
      NAME_LOCKED_STATUSES.includes(currentUser.verificationStatus)
    ) {
      throw new ForbiddenException(
        'The name cannot be changed while the identity is verified or under review',
      );
    }

    if (changesName) {
      try {
        // Comprueba el estado en la misma sentencia que guarda todos los
        // campos del perfil; una transición concurrente no deja cambios parciales.
        const result = await this.userRepository.update(
          {
            id: user.id,
            verificationStatus: In([
              VerificationStatus.UNVERIFIED,
              VerificationStatus.REJECTED,
            ]),
          },
          updateUserDto,
        );

        if (result.affected === 1) {
          return this.getUserOrFail(user.id);
        }

        const latestUser = await this.getUserOrFail(user.id);
        if (NAME_LOCKED_STATUSES.includes(latestUser.verificationStatus)) {
          throw new ForbiddenException(
            'The name cannot be changed while the identity is verified or under review',
          );
        }
      } catch (error) {
        this.handleException(error);
      }
    }

    const userToUpdate = await this.preloadUser(user.id, updateUserDto);

    if (!userToUpdate) {
      throw new NotFoundException(`User with id ${user.id} not found`);
    }

    try {
      return await this.userRepository.save(userToUpdate);
    } catch (error) {
      this.handleException(error);
    }
  }

  async changePassword(user: User, dto: ChangePasswordData): Promise<boolean> {
    const { currentPassword, newPassword } = dto;

    await this.assertCurrentPassword(user.id, currentPassword);

    if (currentPassword === newPassword) {
      throw new BadRequestException(
        'The new password must be different from the current one',
      );
    }

    try {
      await this.userRepository.update(user.id, {
        password: await this.encryptPassword(newPassword),
      });
    } catch (error) {
      this.handleException(error);
    }

    return true;
  }

  async changeEmail(user: User, dto: ChangeEmailData): Promise<User> {
    const newEmail = dto.newEmail.toLowerCase().trim();

    await this.assertCurrentPassword(user.id, dto.currentPassword);

    if (newEmail === user.email) {
      throw new BadRequestException(
        'The new email must be different from the current one',
      );
    }

    try {
      // update() no dispara @BeforeUpdate, por eso el email ya va normalizado.
      await this.userRepository.update(user.id, { email: newEmail });
    } catch (error) {
      this.handleException(error, 'Email is already in use');
    }

    return this.getUserOrFail(user.id);
  }

  async requestVerification(user: User): Promise<User> {
    try {
      // Un único UPDATE condicional garantiza que dos solicitudes simultáneas
      // no puedan ser aceptadas desde el mismo estado previo.
      const result = await this.userRepository.update(
        {
          id: user.id,
          verificationStatus: In([
            VerificationStatus.UNVERIFIED,
            VerificationStatus.REJECTED,
          ]),
        },
        {
          verificationStatus: VerificationStatus.PENDING,
          verificationRequestedAt: new Date(),
          verificationRejectionReason: null,
        },
      );

      if (result.affected !== 1) {
        const currentUser = await this.getUserOrFail(user.id);
        throw new ConflictException(
          currentUser.verificationStatus === VerificationStatus.PENDING
            ? 'The identity is already under review'
            : currentUser.verificationStatus === VerificationStatus.VERIFIED
              ? 'The identity is already verified'
              : 'The verification request cannot be submitted in the current state',
        );
      }

      return await this.getUserOrFail(user.id);
    } catch (error) {
      this.handleException(error);
    }
  }

  // ---------------------------------------------------------------------------
  // Administración
  // ---------------------------------------------------------------------------

  async findAll(
    query: UserFilters,
    sort: UserSort = { by: 'createdAt', direction: 'DESC' },
  ): Promise<IPaginated<User>> {
    const {
      page,
      limit,
      skip,
      role,
      isActive,
      verificationStatus,
      search,
      searchNameOnly,
    } = query;

    const qb = this.userRepository
      .createQueryBuilder('user')
      .select([
        'user.id',
        'user.email',
        'user.fullName',
        'user.info',
        'user.role',
        'user.verificationStatus',
        'user.verificationRequestedAt',
        'user.verificationRejectionReason',
        'user.photoUrl',
        'user.avatar',
        'user.isActive',
        'user.ratingAverage',
        'user.reviewsCount',
        'user.createdAt',
        'user.updatedAt',
      ]);

    if (role) {
      qb.andWhere(':role = ANY(user.role)', { role });
    }

    if (isActive !== undefined) {
      qb.andWhere('user.isActive = :isActive', { isActive });
    }

    if (verificationStatus) {
      qb.andWhere('user.verificationStatus = :verificationStatus', {
        verificationStatus,
      });
    }

    if (search) {
      // Escapa los comodines de LIKE para que se busquen como texto literal.
      const term = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere(
        searchNameOnly
          ? 'user.fullName ILIKE :term'
          : '(user.email ILIKE :term OR user.fullName ILIKE :term)',
        { term },
      );
    }

    if (sort.nulls) {
      qb.orderBy(`user.${sort.by}`, sort.direction, sort.nulls);
    } else {
      qb.orderBy(`user.${sort.by}`, sort.direction);
    }

    const [users, total] = await qb.skip(skip).take(limit).getManyAndCount();

    return { items: users, total, page, limit };
  }

  /**
   * Lista pública: solo cuentas activas y búsqueda solo por nombre, para que
   * nadie pueda averiguar el correo de otra persona probando búsquedas.
   */
  findAllPublic(query: PublicUserFilters): Promise<IPaginated<User>> {
    return this.findAll({
      page: query.page,
      limit: query.limit,
      skip: query.skip,
      search: query.search,
      isActive: true,
      searchNameOnly: true,
    });
  }

  /** Perfil público de una cuenta activa. NOT_FOUND si no existe o está inactiva. */
  async findPublicProfile(id: string): Promise<User> {
    const user = await this.userRepository.findOneBy({ id, isActive: true });

    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    return user;
  }

  /**
   * El superadmin crea una cuenta con los roles que elija. No existía en REST.
   *
   * - Correo ya registrado → CONFLICT, sin crear un segundo registro.
   * - La cuenta queda activa y sin verificar; no se devuelve token: la
   *   persona inicia sesión con su contraseña.
   */
  async createByAdmin(data: CreateUserData): Promise<User> {
    const email = data.email.toLowerCase().trim();

    if (await this.userRepository.exists({ where: { email } })) {
      throw new ConflictException('Email is already in use');
    }

    try {
      const user = this.userRepository.create({
        email,
        fullName: data.fullName.trim(),
        password: await this.encryptPassword(data.password),
        role: [...new Set(data.roles)],
        isActive: true,
        verificationStatus: VerificationStatus.UNVERIFIED,
      });

      const saved = await this.userRepository.save(user);
      return await this.getUserOrFail(saved.id);
    } catch (error) {
      // Dos altas simultáneas con el mismo correo: la restricción UNIQUE → 409.
      this.handleException(error, 'Email is already in use');
    }
  }

  findOneAdmin(id: string): Promise<User> {
    return this.getUserOrFail(id);
  }

  async adminUpdate(id: string, data: AdminUpdateData): Promise<User> {
    // Los campos opcionales ausentes llegan como undefined: se descartan.
    const dto: AdminUpdateData = Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== undefined),
    );
    const userToUpdate = await this.preloadUser(id, dto);

    if (!userToUpdate) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    try {
      return await this.userRepository.save(userToUpdate);
    } catch (error) {
      this.handleException(error, 'Email is already in use');
    }
  }

  async changeRoles(
    admin: User,
    id: string,
    roles: ValidRoles[],
  ): Promise<User> {
    if (admin.id === id && !roles.includes(ValidRoles.ADMIN)) {
      throw new ForbiddenException(
        'No puedes quitarte tu propio rol de ADMIN; pídele a otro ADMIN que lo haga',
      );
    }

    const user = await this.getUserOrFail(id);
    user.role = roles;

    try {
      return await this.userRepository.save(user);
    } catch (error) {
      this.handleException(error);
    }
  }

  async setActiveStatus(
    admin: User,
    id: string,
    isActive: boolean,
  ): Promise<User> {
    if (admin.id === id && !isActive) {
      throw new ForbiddenException(
        'No puedes desactivar ni eliminar tu propia cuenta',
      );
    }

    const user = await this.getUserOrFail(id);
    // HU-20 · Al desactivar se invalidan los JWT vigentes. Aunque la estrategia
    // JWT ya rechaza cuentas inactivas, subir tokenVersion evita que esos
    // tokens vuelvan a servir si la cuenta se reactiva después.
    if (user.isActive && !isActive) {
      user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    }
    user.isActive = isActive;

    try {
      return await this.userRepository.save(user);
    } catch (error) {
      this.handleException(error);
    }
  }

  /** Soft delete: el usuario queda inactivo, sus transacciones se conservan. */
  remove(admin: User, id: string): Promise<User> {
    return this.setActiveStatus(admin, id, false);
  }

  // ---------------------------------------------------------------------------
  // Moderación
  // ---------------------------------------------------------------------------

  findPendingVerifications(pagination: PageData): Promise<IPaginated<User>> {
    return this.findAll(
      {
        page: pagination.page,
        limit: pagination.limit,
        skip: pagination.skip,
        verificationStatus: VerificationStatus.PENDING,
      },
      // Las solicitudes más antiguas primero; las anteriores a la fecha de solicitud, antes.
      { by: 'verificationRequestedAt', direction: 'ASC', nulls: 'NULLS FIRST' },
    );
  }

  async resolveVerification(
    moderator: User,
    userId: string,
    dto: VerificationDecision,
  ): Promise<User> {
    // HU-19 · criterio 3: nadie resuelve su propia solicitud, sin importar su rol.
    if (moderator.id === userId) {
      throw new ForbiddenException(
        'You cannot review your own verification request',
      );
    }

    const nextStatus = dto.approved
      ? VerificationStatus.VERIFIED
      : VerificationStatus.REJECTED;

    try {
      // Un único UPDATE condicional: solo cambia si la solicitud sigue PENDING,
      // así dos moderadores simultáneos no pueden resolver la misma solicitud
      // ni sobrescribir otros datos del perfil.
      const result = await this.userRepository.update(
        { id: userId, verificationStatus: VerificationStatus.PENDING },
        {
          verificationStatus: nextStatus,
          // El motivo solo se guarda al rechazar; aprobar lo limpia.
          verificationRejectionReason: dto.approved
            ? null
            : dto.reason?.trim() || null,
        },
      );

      if (result.affected !== 1) {
        // 404 si el usuario no existe; 409 si existe pero no está PENDING.
        await this.getUserOrFail(userId);
        throw new ConflictException('The user has no pending verification');
      }
    } catch (error) {
      this.handleException(error);
    }

    // El motivo también queda en el log para auditoría.
    this.logger.log(
      `Verification of user ${userId} ${nextStatus} by ${moderator.id}` +
        (dto.reason ? ` - reason: ${dto.reason}` : ''),
    );

    return this.getUserOrFail(userId);
  }

  // ---------------------------------------------------------------------------
  // Helpers privados
  // ---------------------------------------------------------------------------

  private async encryptPassword(password: string): Promise<string> {
    return bcrypt.hash(password, BCRYPT_ROUNDS);
  }

  /**
   * BAD_USER_INPUT si la contraseña actual no coincide (en REST era 403).
   * Lee el hash porque la columna es select: false.
   */
  private async assertCurrentPassword(
    userId: string,
    plainPassword: string,
  ): Promise<void> {
    const record = await this.userRepository.findOne({
      where: { id: userId },
      select: { id: true, password: true },
    });

    const matches = record?.password
      ? await bcrypt.compare(plainPassword, record.password)
      : false;

    if (!matches) {
      throw new BadRequestException('Current password is incorrect');
    }
  }

  private getJwtToken(jwtPayload: JwtPayload) {
    return this.jwtService.sign(jwtPayload);
  }

  private async getUserOrFail(id: string): Promise<User> {
    const user = await this.userRepository.findOneBy({ id });

    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    return user;
  }

  private async preloadUser(
    userId: string,
    updateDto?: Partial<User>,
  ): Promise<User | undefined> {
    return this.userRepository.preload({
      id: userId,
      ...updateDto,
    });
  }

  private handleException(
    error: unknown,
    conflictMessage = EMAIL_ALREADY_REGISTERED,
  ): never {
    if (error instanceof HttpException) {
      throw error;
    }

    this.logger.error(error);

    if (this.isDatabaseError(error) && error.code === '23505') {
      throw new ConflictException(conflictMessage);
    }

    throw new InternalServerErrorException(
      'Unexpected error, check server logs',
    );
  }

  private isDatabaseError(error: unknown): error is {
    code?: string;
    detail?: string;
  } {
    return typeof error === 'object' && error !== null;
  }
}
