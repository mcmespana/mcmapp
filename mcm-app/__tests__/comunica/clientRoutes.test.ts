/**
 * A quién se le pide cada cosa. La app habla con el servidor a través de dos
 * capas (la sesión y el cliente HTTP) que pasan los ids a mano, uno a uno: si
 * dos se cruzan o se pierde un argumento, una familia ve (o cambia) los datos
 * del otro hijo, el gestor abre la salud de otra persona o un pago va a otro
 * perfil. Aquí se llama a cada operación con ids distintos y se mira la
 * petición que sale de verdad por la red.
 *
 * Y lo que no se puede mandar dos veces por un corte (pagos, inscripciones) ni
 * insistir (salud, datos personales): una petición y basta.
 */
import {
  createHttpClient,
  type ComunicaApi,
  type UploadFile,
} from '@/services/comunica/client';
import {
  __resetSessionForTests,
  configureSession,
  currentAccessToken,
  memorySecretStore,
  signIn,
  withSession,
} from '@/services/comunica/session';
import type { Me } from '@/services/comunica/contract';

const me = {
  personId: 'yo',
  name: 'Persona de Prueba',
  delegation: { id: 'd1', name: 'Villaclara' },
  roles: ['monitor'],
  scope: 'delegation',
  canSeeHealth: true,
} as unknown as Me;

const BASE = 'https://api.test';
const file: UploadFile = {
  uri: 'file:///x.pdf',
  name: 'x.pdf',
  mimeType: 'application/pdf',
} as UploadFile;

/** El cliente de verdad detrás de la sesión, como lo usan las pantallas. */
async function connected(fetchImpl: jest.Mock): Promise<ComunicaApi> {
  __resetSessionForTests();
  const http = createHttpClient({
    baseUrl: BASE,
    getToken: currentAccessToken,
    fetchImpl,
  });
  configureSession({
    refresh: (t) => http.refresh(t),
    logout: (t) => http.logout(t),
    secrets: memorySecretStore(),
  });
  await signIn({ accessToken: 'tok', refreshToken: 'ref', expiresIn: 900 }, me);
  return withSession(http);
}

/** Un servidor que rechaza todo con 422: solo interesa lo que se pidió. */
const refusing = () =>
  jest.fn().mockResolvedValue({
    ok: false,
    status: 422,
    json: async () => ({ error: { code: 'validation', message: 'x' } }),
  } as Response);

type Call = (api: ComunicaApi) => Promise<unknown>;
const w = <T>(body: object) => body as T;

/** [qué hace, cómo se llama, qué tiene que salir por la red]. */
const REQUESTS: [string, Call, string][] = [
  // Pasar lista, grupos y fichas.
  [
    'la lista de un grupo',
    (a) => a.getRoll('ses', 'gru', { fresh: true }),
    'GET /v1/sessions/ses/groups/gru/roll?fresh=1',
  ],
  [
    'guardar la lista de un grupo',
    (a) => a.saveRoll('ses', 'gru', w({ n: 1 })),
    'PUT /v1/sessions/ses/groups/gru/roll',
  ],
  [
    'la salud de una persona',
    (a) => a.getHealth('per'),
    'GET /v1/people/per/health',
  ],
  [
    'los datos personales de una persona',
    (a) => a.getPersonal('per'),
    'GET /v1/people/per/personal',
  ],
  [
    'la ficha, sin caché',
    (a) => a.getPerson('per', { fresh: true }),
    'GET /v1/people/per?fresh=1',
  ],
  [
    'un aviso',
    (a) => a.createNotice('per', w({ n: 1 })),
    'POST /v1/people/per/notices',
  ],
  [
    'el pañuelo',
    (a) => a.setScarf('per', w({ n: 1 })),
    'PUT /v1/people/per/scarf',
  ],
  [
    'vincular a un grupo',
    (a) => a.assignGroup('mem', w({ n: 1 })),
    'PUT /v1/memberships/mem/group',
  ],
  [
    '«Hoy le estoy cubriendo»',
    (a) => a.coverGroup('gru'),
    'POST /v1/groups/gru/cover',
  ],
  [
    'la tarjeta de un monitor',
    (a) => a.getMonitorCard('mon'),
    'GET /v1/monitors/mon/card',
  ],
  // Coordinación.
  [
    'la lista de monitores de una sesión',
    (a) => a.saveMonitorsRoll('ses', w({ n: 1 })),
    'PUT /v1/sessions/ses/monitors-roll',
  ],
  [
    'qué lista de monitores se pide',
    (a) =>
      a.getMonitorsRoll(
        { kind: 'weekly', stage: 'mic', session: 'ses' },
        { fresh: true },
      ),
    'GET /v1/coordination/monitors-roll?kind=weekly&stage=mic&session=ses&fresh=1',
  ],
  [
    'los seguimientos de un monitor',
    (a) => a.getFollowUps('mon'),
    'GET /v1/monitors/mon/follow-ups',
  ],
  [
    'un seguimiento nuevo',
    (a) => a.createFollowUp('mon', w({ n: 1 })),
    'POST /v1/monitors/mon/follow-ups',
  ],
  [
    'a quién acompaña',
    (a) => a.assignMonitors('aco', w({ n: 1 })),
    'PUT /v1/accompaniment/companions/aco/monitors',
  ],
  [
    'corregir la sesión del sábado',
    (a) => a.updateSessionPlan('pla', w({ n: 1 })),
    'PUT /v1/coordination/session-plans/pla',
  ],
  [
    'retirar la sesión del sábado',
    (a) => a.withdrawSessionPlan('pla'),
    'DELETE /v1/coordination/session-plans/pla',
  ],
  [
    'recordar la sesión del sábado',
    (a) => a.nudgeSessionPlan('pla', w({ n: 1 })),
    'POST /v1/coordination/session-plans/pla/nudge',
  ],
  [
    'marcarla leída',
    (a) => a.readSessionPlan('pla', w({ n: 1 })),
    'POST /v1/me/session-plans/pla/read',
  ],
  [
    'la lista de un evento',
    (a) => a.saveEventRoll('eve', w({ n: 1 })),
    'PUT /v1/events/eve/roll',
  ],
  // Gestor de un evento.
  [
    'lo nuevo del check-in',
    (a) => a.getManagedCheckins('eve', '2026-10-24T10:00:00Z'),
    'GET /v1/managed-events/eve/checkins?since=2026-10-24T10%3A00%3A00Z',
  ],
  [
    'marcar la llegada',
    (a) => a.checkinManaged('eve', w({ n: 1 })),
    'POST /v1/managed-events/eve/checkin',
  ],
  [
    'la nota de la puerta',
    (a) => a.noteManaged('eve', w({ n: 1 })),
    'POST /v1/managed-events/eve/note',
  ],
  [
    'la habitación',
    (a) => a.setManagedRoom('eve', w({ n: 1 })),
    'POST /v1/managed-events/eve/room',
  ],
  [
    'el cobro en la puerta',
    (a) => a.payManaged('eve', w({ n: 1 })),
    'POST /v1/managed-events/eve/pay',
  ],
  [
    'el precio en la puerta',
    (a) => a.setManagedDoor('eve', w({ n: 1 })),
    'POST /v1/managed-events/eve/door',
  ],
  [
    'la ficha de un inscrito',
    (a) => a.getManagedPerson('eve', 'per', { fresh: true }),
    'GET /v1/managed-events/eve/people/per?fresh=1',
  ],
  [
    'la salud de un inscrito',
    (a) => a.getManagedHealth('eve', 'per'),
    'GET /v1/managed-events/eve/people/per/health',
  ],
  [
    'los datos personales de un inscrito',
    (a) => a.getManagedPersonal('eve', 'per'),
    'GET /v1/managed-events/eve/people/per/personal',
  ],
  // Familias: siempre el perfil primero.
  [
    'los datos de un hijo',
    (a) => a.getProfileDetails('hijo'),
    'GET /v1/profiles/hijo/details',
  ],
  [
    'cambiar los datos de un hijo',
    (a) => a.updateProfileDetails('hijo', w({ n: 1 })),
    'PATCH /v1/profiles/hijo/details',
  ],
  [
    'la salud de un hijo',
    (a) => a.getProfileHealth('hijo'),
    'GET /v1/profiles/hijo/health',
  ],
  [
    'cambiar la salud de un hijo',
    (a) => a.updateProfileHealth('hijo', w({ n: 1 })),
    'PUT /v1/profiles/hijo/health',
  ],
  [
    'los documentos de un hijo',
    (a) => a.getProfileDocuments('hijo'),
    'GET /v1/profiles/hijo/documents',
  ],
  [
    'un documento de un hijo',
    (a) => a.getProfileDocument('hijo', 'doc'),
    'GET /v1/profiles/hijo/documents/doc',
  ],
  [
    'borrar un documento de un hijo',
    (a) => a.deleteProfileDocument('hijo', 'doc', 'cli'),
    'DELETE /v1/profiles/hijo/documents/doc?clientId=cli',
  ],
  [
    'los pagos de un hijo',
    (a) => a.getProfilePayments('hijo'),
    'GET /v1/profiles/hijo/payments',
  ],
  [
    'un pago de un hijo',
    (a) => a.getProfilePayment('hijo', 'pag'),
    'GET /v1/profiles/hijo/payments/pag',
  ],
  [
    'qué se pagaría de un pago',
    (a) => a.getCardCheckout('hijo', { payment: 'pag' }),
    'GET /v1/profiles/hijo/card-checkout?payment=pag',
  ],
  [
    'qué se pagaría de una inscripción',
    (a) => a.getCardCheckout('hijo', { registration: 'ins' }),
    'GET /v1/profiles/hijo/card-checkout?registration=ins',
  ],
  [
    'pagar con tarjeta',
    (a) => a.createCardAttempt('hijo', w({ n: 1 })),
    'POST /v1/profiles/hijo/card-attempts',
  ],
  [
    'preguntar por un pago',
    (a) => a.checkCardAttempt('hijo', 'int', w({ n: 1 })),
    'POST /v1/profiles/hijo/card-attempts/int/check',
  ],
  [
    'la cuenta con la que se paga',
    (a) => a.updateProfilePayAccount('hijo', w({ n: 1 })),
    'PUT /v1/profiles/hijo/payment-method',
  ],
  [
    'una inscripción',
    (a) => a.getProfileRegistration('hijo', 'ins'),
    'GET /v1/profiles/hijo/registrations/ins',
  ],
  [
    'el formulario de un evento',
    (a) => a.getSignupForm('hijo', 'eve'),
    'GET /v1/profiles/hijo/events/eve/signup',
  ],
  [
    'apuntarse',
    (a) => a.signUp('hijo', w({ n: 1 })),
    'POST /v1/profiles/hijo/registrations',
  ],
  [
    'decir que no va',
    (a) => a.declineEvent('hijo', 'eve', w({ n: 1 })),
    'POST /v1/profiles/hijo/events/eve/decline',
  ],
  [
    'cambiar una inscripción',
    (a) => a.updateRegistration('hijo', 'ins', w({ n: 1 })),
    'PATCH /v1/profiles/hijo/registrations/ins',
  ],
  [
    'anular una inscripción',
    (a) => a.cancelRegistration('hijo', 'ins', w({ n: 1 })),
    'POST /v1/profiles/hijo/registrations/ins/cancel',
  ],
  [
    'el formulario avanzado',
    (a) => a.getAdvancedFormUrl('hijo', 'eve'),
    'POST /v1/profiles/hijo/events/eve/advanced-form',
  ],
  [
    'la ficha de un evento para un hijo',
    (a) => a.getProfileEvent('hijo', 'eve', { fresh: true }),
    'GET /v1/profiles/hijo/events/eve?fresh=1',
  ],
  [
    'un evento por su página pública',
    (a) => a.getProfileEventBySlug('hijo', 'pascua', { fresh: true }),
    'GET /v1/profiles/hijo/events/by-slug/pascua?fresh=1',
  ],
  [
    'el calendario de un hijo',
    (a) => a.getProfileCalendar('hijo', { fresh: true }),
    'GET /v1/profiles/hijo/calendar?fresh=1',
  ],
  [
    'una sesión del calendario de un hijo',
    (a) => a.getProfileSession('hijo', 'ses', { fresh: true }),
    'GET /v1/profiles/hijo/sessions/ses?fresh=1',
  ],
];

describe('cada operación pide lo de quien toca', () => {
  it.each(REQUESTS)('%s', async (_what, call, expected) => {
    const f = refusing();
    await expect(call(await connected(f))).rejects.toMatchObject({
      code: 'validation',
    });
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0];
    expect(`${init.method} ${String(url).slice(BASE.length)}`).toBe(expected);
    expect(init.headers.Authorization).toBe('Bearer tok');
    // Las que escriben algo llevan su cuerpo tal cual.
    if (init.body !== undefined && !/advanced-form|cover$/.test(expected)) {
      expect(JSON.parse(init.body)).toEqual({ n: 1 });
    }
  });

  it('un id con una barra no se sale de su sitio en la dirección', async () => {
    const f = refusing();
    const api = await connected(f);
    await api.getProfileHealth('hijo/../otro').catch(() => {});
    expect(f.mock.calls[0][0]).toBe(
      `${BASE}/v1/profiles/hijo%2F..%2Fotro/health`,
    );
  });

  it('subir un archivo: el perfil, el documento y los campos van donde toca', async () => {
    const f = refusing();
    const api = await connected(f);
    await api
      .updateProfileDocument(
        'hijo',
        'doc',
        { clientId: 'cli', name: 'N' },
        file,
      )
      .catch(() => {});
    await api
      .createProfileDocument('hijo', { clientId: 'cli', name: 'N' }, file)
      .catch(() => {});
    await api
      .uploadProfilePhoto('hijo', { clientId: 'cli' }, file)
      .catch(() => {});
    expect(
      f.mock.calls.map(
        ([u, i]) => `${i.method} ${String(u).slice(BASE.length)}`,
      ),
    ).toEqual([
      'PATCH /v1/profiles/hijo/documents/doc',
      'POST /v1/profiles/hijo/documents',
      'PUT /v1/profiles/hijo/photo',
    ]);
    // El archivo va en multipart: con `Content-Type` de JSON el servidor no lo lee.
    for (const [, init] of f.mock.calls) {
      expect(init.body).toBeInstanceOf(FormData);
      expect(init.headers['Content-Type']).toBeUndefined();
    }
  });

  it('las descargas llevan la sesión y el perfil y el documento en su sitio', async () => {
    const api = await connected(jest.fn());
    expect(api.documentFileSource('hijo', 'doc')).toMatchObject({
      uri: `${BASE}/v1/profiles/hijo/documents/doc/file`,
      headers: { Authorization: 'Bearer tok' },
    });
    expect(api.eventFileSource('hijo', 'eve', 'doc')).toMatchObject({
      uri: `${BASE}/v1/profiles/hijo/events/eve/documents/doc`,
      headers: { Authorization: 'Bearer tok' },
    });
  });
});

describe('con un corte de red', () => {
  const cut = () =>
    jest.fn().mockRejectedValue(new TypeError('Network request failed'));

  it.each<[string, Call]>([
    ['un pago con tarjeta', (a) => a.createCardAttempt('hijo', w({}))],
    ['una inscripción', (a) => a.signUp('hijo', w({}))],
    ['un cobro en la puerta', (a) => a.payManaged('eve', w({}))],
    ['una lista', (a) => a.saveRoll('ses', 'gru', w({}))],
    ['la salud', (a) => a.getHealth('per')],
    ['la salud de un inscrito', (a) => a.getManagedHealth('eve', 'per')],
    ['los datos personales', (a) => a.getPersonal('per')],
    ['los seguimientos', (a) => a.getFollowUps('mon')],
    ['la tarjeta de un monitor', (a) => a.getMonitorCard('mon')],
    ['cubrir un grupo', (a) => a.coverGroup('gru')],
  ])('%s se manda UNA vez y se dice que no hay red', async (_what, call) => {
    const f = cut();
    await expect(call(await connected(f))).rejects.toMatchObject({
      code: 'network',
    });
    expect(f).toHaveBeenCalledTimes(1);
  });
});

it('una pasarela «simulada» que llega del servidor de verdad es un error, no un pago de mentira', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const f = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ attemptId: 'int', simulated: true }),
  } as Response);
  const api = await connected(f);
  await expect(api.createCardAttempt('hijo', w({}))).rejects.toMatchObject({
    code: 'bad_response',
  });
  jest.restoreAllMocks();
});
