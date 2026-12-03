import { validate } from 'class-validator';
import { IsFutureDate, isFutureDate } from './is-future-date';

class Meeting {
  @IsFutureDate()
  when: unknown;
}

const errorsFor = async (when: unknown) =>
  validate(Object.assign(new Meeting(), { when }));

describe('IsFutureDate', () => {
  const now = new Date('2026-12-01T12:00:00Z');

  it('isFutureDate acepta solo fechas posteriores a now', () => {
    expect(isFutureDate(new Date('2026-12-01T12:00:01Z'), now)).toBe(true);
    expect(isFutureDate(now, now)).toBe(false);
    expect(isFutureDate(new Date('2020-01-01'), now)).toBe(false);
  });

  it('isFutureDate rechaza lo que no es una fecha válida', () => {
    expect(isFutureDate('2099-01-01', now)).toBe(false);
    expect(isFutureDate(new Date('no es fecha'), now)).toBe(false);
    expect(isFutureDate(undefined, now)).toBe(false);
  });

  it('el decorador deja pasar una fecha futura', async () => {
    await expect(
      errorsFor(new Date(Date.now() + 60_000)),
    ).resolves.toHaveLength(0);
  });

  it('el decorador falla con un mensaje que nombra el campo', async () => {
    const [error] = await errorsFor(new Date('2000-01-01'));
    expect(error.constraints).toEqual({
      isFutureDate: 'when debe ser una fecha futura',
    });
  });
});
