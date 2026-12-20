/**
 * `worthWarning`: los fallos de Comunica que el cliente ya avisa (403, 5xx,
 * plazo) o que son el entorno (sin red, sesión cambiada) no abren otra issue
 * en Sentry con el título de la pantalla (MCMAPP-2W, -2Y, -36, -46).
 */
import { ComunicaApiError } from '@/services/comunica/client';
import { worthWarning } from '@/utils/comunica/worthWarning';

describe('worthWarning', () => {
  it('no avisa de lo que ya está avisado o es el entorno', () => {
    for (const e of [
      new ComunicaApiError('network', 'Sin conexión con el servidor'),
      new ComunicaApiError(
        'network',
        'Comunica tarda demasiado en contestar',
        0,
        'timeout',
      ),
      new ComunicaApiError(
        'unauthenticated',
        'La sesión ha cambiado',
        401,
        'session_changed',
      ),
      new ComunicaApiError('forbidden', 'No tienes acceso a esto.', 403),
      new ComunicaApiError('crm_unavailable', 'db_error', 503),
    ]) {
      expect(worthWarning(e)).toBe(false);
    }
  });

  it('sí avisa de lo demás', () => {
    expect(
      worthWarning(new ComunicaApiError('validation', 'Falta la fecha', 422)),
    ).toBe(true);
    expect(
      worthWarning(new ComunicaApiError('bad_response', 'Respuesta rara')),
    ).toBe(true);
    expect(worthWarning(new TypeError("Cannot read property 'map'"))).toBe(
      true,
    );
  });
});
