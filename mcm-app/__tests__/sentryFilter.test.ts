// Qué llega a Sentry (`utils/sentryFilter.ts`). Casos sacados de issues
// reales del 2026-12-04: a Sentry solo fallos de la app, agrupados por lo que
// dicen y sin datos de personas.

import {
  filterEvent,
  groupingKey,
  isNoise,
  scrubUrls,
} from '@/utils/sentryFilter';

describe('isNoise', () => {
  it('descarta lo que es el entorno, no la app', () => {
    for (const msg of [
      'Error encountered while fetching Expo token: Error: fetch failed: La conexión de red se ha perdido..',
      'Fetching the token failed: java.util.concurrent.ExecutionException: java.io.IOException: TOO_MANY_REGISTRATIONS',
      'Fetching the token failed: java.util.concurrent.ExecutionException: java.io.IOException: SERVICE_NOT_AVAILABLE',
      'Error encountered while fetching Expo token: Error: fetch failed: A TLS error caused the secure connection to fail..',
      'Error encountered while fetching Expo token: Error: fetch failed: S’ha esgotat el temps de la sol·licitud..',
      'fetch failed: java.net.SocketException: Software caused connection abort',
      'Firebase: Error (auth/network-request-failed).',
      // Más mensajes reales de issues resueltas el 20/12/2026 (MCMAPP-T, -28,
      // -2A, -3B).
      'Error encountered while fetching Expo token: Error: fetch failed: java.io.IOException: Required SETTINGS preface not received.',
      'Error encountered while fetching Expo token, expected an OK response, received: 503 (body: "upstream connect error or disconnect/reset before headers. reset reason: connection termination").',
      'Error encountered while fetching Expo token: Error: fetch failed: La conexión a internet parece estar desactivada..',
      'Error encountered while fetching Expo token: Error: fetch failed: java.net.SocketException: Software caused connection abort.',
    ]) {
      expect(isNoise(['[push] registerAndSaveToken:', new Error(msg)])).toBe(
        true,
      );
    }
  });

  it('deja pasar los fallos de verdad', () => {
    expect(isNoise(['x', new Error('DEVELOPER_ERROR: Follow…')])).toBe(false);
    expect(isNoise(['[comunica] 403 GET /v1/today'])).toBe(false);
    expect(isNoise([new TypeError("Cannot read property 'map'")])).toBe(false);
  });
});

describe('scrubUrls (MCMAPP-G: el formulario del CRM llevaba DNI y teléfono)', () => {
  it('quita la query de las URLs', () => {
    const text =
      'Unable to open URL: https://movimientoconsolacion.sinergiacrm.org/index.php?entryPoint=x&first_name=Ana&email1=a%40b.com&phone_mobile=600000000&stic_identification_number_c=00000000T';
    const out = scrubUrls(text);
    expect(out).toBe(
      'Unable to open URL: https://movimientoconsolacion.sinergiacrm.org/index.php?…',
    );
    expect(out).not.toMatch(/Ana|600000000|00000000T/);
  });

  it('y la de las rutas del API', () => {
    expect(
      scrubUrls('[comunica] 403 GET /v1/profiles/x/card-checkout?payment=y'),
    ).toBe('[comunica] 403 GET /v1/profiles/x/card-checkout?…');
  });
});

describe('groupingKey', () => {
  it('agrupa por lo que dice, sin ids', () => {
    const a = groupingKey(
      '[comunica] 403 GET /v1/sessions/00000cd3-ae77-de77-32da-6adbe834df35/groups/0000050a-3ebf-223b-02d7-6adbe79ff297/roll',
    );
    const b = groupingKey(
      '[comunica] 403 GET /v1/sessions/00000ab1-ae77-de77-32da-6adbe834df35/groups/00000111-3ebf-223b-02d7-6adbe79ff297/roll',
    );
    expect(a).toBe(b);
    expect(a).toBe('[comunica] 403 GET /v1/sessions/:id/groups/:id/roll');
  });
});

describe('filterEvent (beforeSend)', () => {
  it('descarta una excepción sin capturar que es solo «sin red»', () => {
    expect(
      filterEvent({
        exception: {
          values: [
            { value: 'fetch failed: La conexión de red se ha perdido.' },
          ],
        },
      }),
    ).toBeNull();
  });

  it('descarta un plazo agotado aunque el mensaje no lo diga (TimeoutError)', () => {
    expect(
      filterEvent({
        exception: { values: [{ type: 'TimeoutError', value: 'timeout' }] },
      }),
    ).toBeNull();
    expect(
      filterEvent({
        exception: { values: [{ type: 'TypeError', value: 'timeout' }] },
      }),
    ).not.toBeNull();
  });

  it('limpia las URLs de una que sí pasa', () => {
    const ev = filterEvent({
      exception: {
        values: [{ value: 'Unable to open URL: https://x.org/a?dni=1&tel=2' }],
      },
    });
    expect(ev?.exception?.values?.[0]?.value).toBe(
      'Unable to open URL: https://x.org/a?…',
    );
  });
});
