/**
 * Tests de `utils/networkErrors.ts`: decide qué errores son «no hay red» y,
 * por tanto, no se reportan a Sentry como fallos.
 */
import { isOfflineError } from '@/utils/networkErrors';

describe('isOfflineError', () => {
  it('reconoce el fallo real del token de push sin red (Android)', () => {
    const err = new Error(
      'Error encountered while fetching Expo token: Error: fetch failed: java.net.UnknownHostException: Unable to resolve host "exp.host": No address associated with hostname.',
    );
    expect(isOfflineError(err)).toBe(true);
  });

  it('reconoce los mensajes típicos de RN, iOS y Firebase', () => {
    for (const msg of [
      'Network request failed',
      'The Internet connection appears to be offline.',
      'java.net.SocketTimeoutException: timeout',
      'Failed to connect to exp.host/1.2.3.4:443',
    ]) {
      expect(isOfflineError(new Error(msg))).toBe(true);
    }
    expect(
      isOfflineError(
        Object.assign(new Error('x'), { code: 'auth/network-request-failed' }),
      ),
    ).toBe(true);
  });

  it('mira dentro de la causa', () => {
    const inner = new Error('java.net.UnknownHostException: exp.host');
    const outer = Object.assign(new Error('wrapper'), { cause: inner });
    expect(isOfflineError(outer)).toBe(true);
  });

  it('NO confunde un fallo de verdad con falta de red', () => {
    expect(isOfflineError(new Error('PERMISSION_DENIED'))).toBe(false);
    expect(isOfflineError(new Error('projectId is required'))).toBe(false);
    expect(isOfflineError(null)).toBe(false);
    expect(isOfflineError(undefined)).toBe(false);
    expect(isOfflineError('boom')).toBe(false);
  });
});

describe('isOfflineError — mensajes de iOS traducidos', () => {
  it('reconoce los de Sentry en español y catalán', () => {
    for (const msg of [
      'Error encountered while fetching Expo token: Error: fetch failed: La conexión de red se ha perdido..',
      'Error encountered while fetching Expo token: Error: fetch failed: La conexión a internet parece estar desactivada..',
      'Error encountered while fetching Expo token: Error: fetch failed: La connexió a internet sembla desactivada..',
      'Error encountered while fetching Expo token: Error: fetch failed: La connexió de xarxa s’ha perdut..',
      'Failed to check for update: Unknown error: La conexión segura ha fallado debido a un error de TLS.',
    ]) {
      expect(isOfflineError(new Error(msg))).toBe(true);
    }
  });
});

describe('isOfflineError — plazo agotado o petición cortada', () => {
  it('un error con name TimeoutError o AbortError cuenta como sin red', () => {
    const timeout = Object.assign(new Error('timeout'), {
      name: 'TimeoutError',
    });
    const abort = Object.assign(new Error('The operation was aborted.'), {
      name: 'AbortError',
    });
    expect(isOfflineError(timeout)).toBe(true);
    expect(isOfflineError(abort)).toBe(true);
    expect(
      isOfflineError(Object.assign(new Error('x'), { cause: timeout })),
    ).toBe(true);
  });

  it('pero no cualquier otro name', () => {
    expect(
      isOfflineError(
        Object.assign(new Error('timeout'), { name: 'TypeError' }),
      ),
    ).toBe(false);
  });
});
