/**
 * Los fallos de Live Activities que son el sistema (app en segundo plano,
 * aparato sin Live Activities, actividad quitada por la persona) no abren
 * issue en Sentry (MCMAPP-3R, -38, -31).
 */
import { isExpectedLiveActivityError } from '@/utils/liveActivity/expectedErrors';

const wrapped = (fn: string, cause: string) =>
  Object.assign(new Error(`Calling the '${fn}' function has failed`), {
    cause: new Error(cause),
  });

describe('isExpectedLiveActivityError', () => {
  it('reconoce los casos reales de Sentry', () => {
    for (const e of [
      wrapped(
        'start',
        'Failed to start live activity: No se ha podido completar la operación. Target is not foreground',
      ),
      wrapped('start', 'Live Activities are not supported on this device'),
      wrapped(
        'update',
        "Can't find live activity with id: 80B6780B-CD70-4ED3-9EFC-295299F5B8FB",
      ),
    ]) {
      expect(isExpectedLiveActivityError(e)).toBe(true);
    }
  });

  it('no esconde un fallo de verdad', () => {
    expect(
      isExpectedLiveActivityError(wrapped('start', 'Invalid props: title')),
    ).toBe(false);
    expect(isExpectedLiveActivityError(new Error('boom'))).toBe(false);
    expect(isExpectedLiveActivityError(null)).toBe(false);
  });
});
