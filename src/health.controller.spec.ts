import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('responde ok con el nombre del servicio', () => {
    expect(new HealthController().check()).toMatchObject({
      status: 'ok',
      service: 'trendy-graphql',
    });
  });
});
