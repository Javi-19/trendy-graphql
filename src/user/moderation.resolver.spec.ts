import { ArgumentMetadata, BadRequestException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { PaginationArgs } from '../common/args/pagination.args';
import { createValidationPipe } from '../common/errors/validation-error';
import { ResolveVerificationArgs } from './args/resolve-verification.args';
import { User } from './entities/user.entity';
import { ValidRoles } from './enums/valid-roles.enum';
import { ModerationResolver } from './moderation.resolver';
import { UserService } from './user.service';

const UUID = '6f9619ff-8b86-4011-b42d-00c04fc964ff';

const validateArgs = (value: object) =>
  createValidationPipe().transform(value, {
    type: 'body',
    metatype: ResolveVerificationArgs as ArgumentMetadata['metatype'],
  });

describe('ModerationResolver', () => {
  const userService = {
    requestVerification: jest.fn(),
    findPendingVerifications: jest.fn(),
    resolveVerification: jest.fn(),
  };
  const resolver = new ModerationResolver(
    userService as unknown as UserService,
  );
  const user = { id: 'u1' } as User;

  beforeEach(() => jest.clearAllMocks());

  it('requestVerification usa el usuario autenticado', () => {
    void resolver.requestVerification(user);
    expect(userService.requestVerification).toHaveBeenCalledWith(user);
  });

  it('pendingVerifications pagina con el servicio', () => {
    const pagination = new PaginationArgs();
    void resolver.pendingVerifications(pagination);
    expect(userService.findPendingVerifications).toHaveBeenCalledWith(
      pagination,
    );
  });

  it('resolveVerification pasa el moderador, el usuario y la decisión', () => {
    const input = { approved: false, reason: 'Foto borrosa' };
    void resolver.resolveVerification(user, { userId: 'u2', input });
    expect(userService.resolveVerification).toHaveBeenCalledWith(
      user,
      'u2',
      input,
    );
  });

  it('pendingVerifications y resolveVerification son solo para MODERATOR y ADMIN', () => {
    for (const name of [
      'pendingVerifications',
      'resolveVerification',
    ] as const) {
      expect(
        Reflect.getMetadata(ROLES_KEY, ModerationResolver.prototype[name]),
      ).toEqual([ValidRoles.MODERATOR, ValidRoles.ADMIN]);
    }
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        ModerationResolver.prototype.requestVerification,
      ),
    ).toEqual([]);
    expect(
      Reflect.getMetadata(
        GUARDS_METADATA,
        ModerationResolver.prototype.requestVerification,
      ),
    ).toHaveLength(2);
  });
});

describe('ResolveVerificationArgs', () => {
  it('aprobar no exige motivo', async () => {
    await expect(
      validateArgs({ userId: UUID, input: { approved: true } }),
    ).resolves.toBeDefined();
  });

  it('rechazar sin motivo es BAD_USER_INPUT en input.reason', async () => {
    await expect(
      validateArgs({ userId: UUID, input: { approved: false } }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      validateArgs({ userId: UUID, input: { approved: false, reason: '   ' } }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rechazar con motivo es válido y el motivo llega recortado', async () => {
    const args = (await validateArgs({
      userId: UUID,
      input: { approved: false, reason: '  Documento ilegible ' },
    })) as ResolveVerificationArgs;
    expect(args.input.reason).toBe('Documento ilegible');
  });

  it('un motivo de más de 300 caracteres se rechaza aunque se apruebe', async () => {
    await expect(
      validateArgs({
        userId: UUID,
        input: { approved: true, reason: 'x'.repeat(301) },
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
