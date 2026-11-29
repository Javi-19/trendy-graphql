import { User } from '../user/entities/user.entity';
import { UserService } from '../user/user.service';
import { AuthResolver } from './auth.resolver';

describe('AuthResolver', () => {
  const userService = {
    create: jest.fn(),
    login: jest.fn(),
    logout: jest.fn(),
  };
  const resolver = new AuthResolver(userService as unknown as UserService);
  const user = { id: 'user-1' } as User;

  beforeEach(() => jest.clearAllMocks());

  it('register delega en UserService.create', async () => {
    const input = {
      email: 'ana@example.com',
      password: 'Password1',
      fullName: 'Ana',
    };
    userService.create.mockResolvedValue({ token: 't', user });

    await expect(resolver.register(input)).resolves.toEqual({
      token: 't',
      user,
    });
    expect(userService.create).toHaveBeenCalledWith(input);
  });

  it('login delega en UserService.login', async () => {
    const input = { email: 'ana@example.com', password: 'Password1' };
    userService.login.mockResolvedValue({ token: 't', user });

    await expect(resolver.login(input)).resolves.toEqual({ token: 't', user });
    expect(userService.login).toHaveBeenCalledWith(input);
  });

  it('me devuelve el usuario autenticado', () => {
    expect(resolver.me(user)).toBe(user);
  });

  it('logout delega en UserService.logout', async () => {
    userService.logout.mockResolvedValue(true);

    await expect(resolver.logout(user)).resolves.toBe(true);
    expect(userService.logout).toHaveBeenCalledWith(user);
  });
});
