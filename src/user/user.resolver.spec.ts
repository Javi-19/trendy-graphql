import { User } from './entities/user.entity';
import { UserResolver } from './user.resolver';
import { UserService } from './user.service';

describe('UserResolver (cuenta propia)', () => {
  const userService = {
    updateMe: jest.fn(),
    changePassword: jest.fn(),
    changeEmail: jest.fn(),
  };
  const resolver = new UserResolver(userService as unknown as UserService);
  const user = { id: 'user-1' } as User;

  beforeEach(() => jest.clearAllMocks());

  it('updateMe actúa sobre el usuario autenticado', () => {
    void resolver.updateMe(user, { info: 'Hola' });
    expect(userService.updateMe).toHaveBeenCalledWith(user, { info: 'Hola' });
  });

  it('changePassword delega en el servicio', () => {
    const input = { currentPassword: 'a', newPassword: 'Password2' };
    void resolver.changePassword(user, input);
    expect(userService.changePassword).toHaveBeenCalledWith(user, input);
  });

  it('changeEmail delega en el servicio', () => {
    const input = { currentPassword: 'a', newEmail: 'n@example.com' };
    void resolver.changeEmail(user, input);
    expect(userService.changeEmail).toHaveBeenCalledWith(user, input);
  });
});
