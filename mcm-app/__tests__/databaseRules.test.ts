/**
 * Contrato de `database.rules.json`.
 *
 * Cada caso es un path REAL que alguien toca hoy: la columna "quién" dice el
 * fichero y la línea de donde sale. Si mueves una escritura de sitio, este
 * test es el que se entera.
 *
 * Los tres escenarios que importan:
 *   - `FLAGS_ON`  → cómo queda el día del despliegue (banderas de `/_config`
 *     en `true`, que es lo que hay que sembrar ANTES de desplegar).
 *   - `FLAGS_OFF` → a dónde vamos: el panel con auth real y las funciones con
 *     credencial de servidor. Aquí se comprueba que lo privado queda cerrado.
 *   - Sin `/_config` → el escenario del olvido. Se documenta qué se rompe.
 */

import { isAllowed, loadRules, type RulesContext } from './helpers/rulesEngine';

const rules = loadRules();

/** Cliente anónimo (la app sin login, y el panel entero) con banderas puestas. */
const FLAGS_ON: RulesContext = {
  auth: null,
  config: { legacyPanelWrites: true, legacyNotificationsOpen: true },
};

/** El futuro: banderas apagadas. */
const FLAGS_OFF: RulesContext = {
  auth: null,
  config: { legacyPanelWrites: false, legacyNotificationsOpen: false },
};

/** El escenario del olvido: `/_config` no existe en la base de datos. */
const NO_CONFIG: RulesContext = { auth: null };

const ALICE: RulesContext = { ...FLAGS_ON, auth: { uid: 'alice' } };

const EV = 'activities/visitapapa26';
const DEVICE = 'device-abc';

function can(path: string, op: 'read' | 'write', ctx: RulesContext) {
  return isAllowed(rules, path, op, ctx);
}

// ─────────────────────────────────────────────────────────────────────────────
// LA APP — tiene que funcionar con las banderas en CUALQUIER estado.
// La app no depende de `/_config` para nada: si algo de aquí falla con
// FLAGS_OFF, es que hemos colado un permiso de la app dentro de una bandera.
// ─────────────────────────────────────────────────────────────────────────────

describe('app: lecturas públicas', () => {
  const reads: [string, string][] = [
    ['songs/data', 'CategoriesScreen / SongListScreen'],
    ['songs/updatedAt', 'useFirebaseData'],
    ['songs/version', 'catálogo de la web (2.8) — aviso de versión nueva'],
    ['songs/tags/data', 'useSongTags — catálogo de etiquetas'],
    ['songs/tags/updatedAt', 'useSongTags'],
    ['albums/data', 'FotosScreen'],
    ['calendars/data', 'useCalendarConfigs'],
    ['panuelo/data', 'usePanuelo — catálogo de piezas'],
    ['panuelo/updatedAt', 'useFirebaseData'],
    ['profileConfig/data', 'ProfileConfigContext'],
    ['profileConfig/updatedAt', 'ProfileConfigContext'],
    ['seccion_oracion/lecturas/2026-08-13', 'useDailyReadings'],
    ['frases/data', 'usePhraseCatalog — frase del día de Contigo'],
    ['frases/updatedAt', 'useFirebaseData'],
    ['recursos', 'useRecursos — estantería de lecturas'],
    ['notifications', 'pushNotificationService'],
    ['activities/_meta/data', 'ActiveEventContext'],
    [`${EV}/_meta`, 'useEventsMeta'],
    [`${EV}/horario/data`, 'HorarioScreen'],
    [`${EV}/horario2/data`, 'HorarioScreen (varios horarios)'],
    [`${EV}/horario2/meta`, 'useEventHorarios — nombre y color del horario'],
    [`${EV}/horario2/updatedAt`, 'useEventHorarios — sondeo'],
    [`${EV}/compartiendo/data`, 'ReflexionesScreen'],
    [`${EV}/evaluacion/data`, 'EvaluacionScreen'],
    [`${EV}/evaluacion/updatedAt`, 'useFirebaseData'],
    ['jubileo/materiales/data', 'MaterialesScreen'],
    ['jubileo/evaluacion/data', 'EvaluacionScreen (evento legacy)'],
    ['surveys/_index/data', 'useActiveSurveys'],
    ['surveys/enc1/data', 'SurveyScreen'],
    ['surveys/enc1/updatedAt', 'useFirebaseData'],
    ['app/evaluationConfig/data', 'EvaluacionAppScreen'],
    [`app/evaluations/${DEVICE}`, 'EvaluacionAppScreen (la suya)'],
    ['wordle/daily-words', 'useWordleWords'],
    ['wordle/stats', 'useWordleLeaderboard'],
    ['choirs', 'choirDirectoryService.listChoirs'],
    ['choirs/coro-1', 'choirDirectoryService.fetchChoir'],
    ['playlistShares/1234', 'cloudPlaylistService'],
    ['choirSessions/coro-1', 'choirSessionService'],
    ['montajes/lista', 'MCM Cantoral · lista de montajes'],
    ['montajes/datos/vs26', 'MCM Cantoral · un montaje'],
    ['songs/packs', 'MCM Cantoral · repertorios'],
    ['songs/cantoralConfig', 'MCM Cantoral · Navidad y revisión'],
    ['tecnica/inventario', 'MCM Cantoral · inventario'],
    ['tecnica/historial/p1', 'MCM Cantoral · historial de una pieza'],
    ['tecnica/montajes/lista', 'MCM Cantoral · montajes'],
    ['tecnica/montajes/datos/vs26', 'MCM Cantoral · un montaje'],
    ['tecnica/mapeos/lista', 'MCM Cantoral · mapeos'],
    ['tecnica/mapeos/datos/x1', 'MCM Cantoral · un mapeo'],
    ['tecnica/fallitos', 'MCM Cantoral · fallitos'],
    ['tecnica/aciertitos', 'MCM Cantoral · aciertitos'],
    [`pushTokens/${DEVICE}`, 'pushNotificationService (el suyo)'],
    [
      `${EV}/evaluacion/respuestas/${DEVICE}`,
      'EvaluacionScreen.checkSubmitted',
    ],
    [`surveys/enc1/respuestas/${DEVICE}`, 'SurveyScreen.checkSubmitted'],
    [
      'surveyReports/congreso-x7k2pq/data',
      'página pública /informe/<slug> del panel',
    ],
  ];

  it.each(reads)('lee %s (%s) con las banderas puestas', (path) => {
    expect(can(path, 'read', FLAGS_ON)).toBe(true);
  });

  it.each(reads)('lee %s (%s) con las banderas APAGADAS', (path) => {
    expect(can(path, 'read', FLAGS_OFF)).toBe(true);
  });
});

describe('app: escrituras sin login', () => {
  const writes: [string, string][] = [
    ['songs/ediciones/-Nabc', 'SongDetailScreen'],
    ['songs/solicitudes/-Nabc', 'SuggestSongModal'],
    ['songs/fallitos/-Nabc', 'SongDetailScreen'],
    ['songs/fallitos/entrada/Titulo/-Nabc', 'ReportBugsModal'],
    [`${EV}/compartiendo/data/-Nabc`, 'ReflexionesScreen'],
    [`${EV}/compartiendo/updatedAt`, 'ReflexionesScreen'],
    [`${EV}/evaluacion/respuestas/${DEVICE}`, 'EvaluacionScreen'],
    // El que estaba roto: la app lo escribe y las reglas viejas lo denegaban.
    [`${EV}/evaluacion/updatedAt`, 'EvaluacionScreen:77'],
    ['jubileo/compartiendo/data/-Nabc', 'ReflexionesScreen (legacy)'],
    [`jubileo/evaluacion/respuestas/${DEVICE}`, 'EvaluacionScreen (legacy)'],
    ['jubileo/evaluacion/updatedAt', 'EvaluacionScreen (legacy)'],
    [`surveys/enc1/respuestas/${DEVICE}`, 'SurveyScreen'],
    ['surveys/enc1/updatedAt', 'SurveyScreen:95'],
    ['app/feedback/bug/-Nabc', 'AppFeedbackModal'],
    [`app/evaluations/${DEVICE}`, 'EvaluacionAppScreen'],
    [`pushTokens/${DEVICE}`, 'pushNotificationService.register'],
    [`pushTokens/${DEVICE}/lastActive`, 'pushNotificationService (heartbeat)'],
    ['wordle/stats/u1', 'useWordleStats'],
    ['wordle/users/u1', 'useWordleStats'],
    ['wordle/2026-08-13/1/-Nabc', 'useWordleStats'],
    ['wordle/2026-08-13/updatedAt', 'useWordleStats:83'],
    ['playlistShares/1234', 'cloudPlaylistService'],
    ['choirSessions/coro-1', 'choirSessionService.create'],
    ['choirSessions/coro-1/playlist', 'choirSessionService.publish'],
    ['choirSessions/coro-1/master/lastSeen', 'choirSessionService.publish'],
    ['choirs/coro-1', 'choirDirectoryService.createChoir'],
    ['choirs/coro-1/name', 'choirDirectoryService.renameChoir'],
    ['choirs/coro-1/playlists/1234', 'choirDirectoryService.upsertPlaylist'],
    ['montajes/lista/vs26', 'MCM Cantoral · montajes (crear)'],
    ['montajes/lista/vs26/updatedAt', 'MCM Cantoral · montajes (cola)'],
    ['montajes/datos/vs26', 'MCM Cantoral · montajes (crear)'],
    ['montajes/datos/vs26/marks/ida/a1', 'MCM Cantoral · montajes (check)'],
    ['tecnica/inventario/piezas/p1', 'MCM Cantoral · inventario (cola)'],
    ['tecnica/inventario/revisiones/r1/m/p1', 'MCM Cantoral · revisión'],
    ['tecnica/historial/p1/h1', 'MCM Cantoral · historial'],
    ['tecnica/montajes/lista/vs26/updatedAt', 'MCM Cantoral · montajes'],
    ['tecnica/montajes/datos/vs26/marks/ida/a1', 'MCM Cantoral · montajes'],
    ['tecnica/mapeos/lista/x1', 'MCM Cantoral · mapeos'],
    ['tecnica/mapeos/datos/x1/est/c1', 'MCM Cantoral · mapeos'],
    ['tecnica/fallitos/f1/d', 'MCM Cantoral · fallitos'],
    ['tecnica/aciertitos/a1', 'MCM Cantoral · aciertitos'],
  ];

  it.each(writes)('escribe %s (%s) con las banderas puestas', (path) => {
    expect(can(path, 'write', FLAGS_ON)).toBe(true);
  });

  it.each(writes)('escribe %s (%s) con las banderas APAGADAS', (path) => {
    expect(can(path, 'write', FLAGS_OFF)).toBe(true);
  });
});

describe('app: datos del usuario autenticado', () => {
  it('el pañuelo de cada persona es suyo y de nadie más', () => {
    const mine = { auth: { uid: 'u1' } };
    const other = { auth: { uid: 'u2' } };
    expect(can('users/u1/panuelo', 'read', mine)).toBe(true);
    expect(can('users/u1/panuelo/items/pionero-alpha', 'write', mine)).toBe(
      true,
    );
    expect(can('users/u1/panuelo', 'read', other)).toBe(false);
    expect(can('users/u1/panuelo/items/medalla', 'write', other)).toBe(false);
    expect(can('users/u1/panuelo/items/medalla', 'write', FLAGS_ON)).toBe(
      false,
    );
  });

  it('el dueño lee y escribe su nodo', () => {
    expect(can('users/alice/contigo/habits/2026-08-13', 'read', ALICE)).toBe(
      true,
    );
    expect(can('users/alice/contigo/habits/2026-08-13', 'write', ALICE)).toBe(
      true,
    );
    expect(
      can('users/alice/surveysAnswered/survey_done_1', 'write', ALICE),
    ).toBe(true);
    expect(can('users/alice/isAdmin', 'read', ALICE)).toBe(true);
  });

  it('nadie lee el nodo de otro', () => {
    expect(can('users/bob/contigo/habits/2026-08-13', 'read', ALICE)).toBe(
      false,
    );
    expect(can('users/bob', 'write', ALICE)).toBe(false);
  });

  it('un anónimo no toca /users', () => {
    expect(can('users/alice', 'read', FLAGS_ON)).toBe(false);
    expect(can('users', 'read', FLAGS_ON)).toBe(false);
  });

  it('NADIE se nombra admin a sí mismo', () => {
    // El `.write` de `users/$uid` cascadea hasta `isAdmin`, así que un
    // `".write": false` debajo NO lo revocaba: hacía falta un `.validate`.
    // Escalada de privilegios de libro — cualquiera con sesión se ponía
    // isAdmin = true y se abría el panel secreto del cantoral.
    expect(can('users/alice/isAdmin', 'write', ALICE)).toBe(false);
  });

  it('un admin sí puede nombrar admin a otro', () => {
    const admin: RulesContext = { ...ALICE, admins: ['alice'] };
    expect(can('users/alice/isAdmin', 'write', admin)).toBe(true);
  });

  it('borrar la cuenta entera sigue funcionando', () => {
    // `deleteUserData` hace remove() de `users/<uid>`, que arrastra isAdmin.
    // RTDB no valida los borrados, así que el `.validate` no lo bloquea.
    expect(isAllowed(rules, 'users/alice', 'write', ALICE, true)).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// EL PANEL — depende de las banderas. Con ellas puestas funciona igual que hoy.
// ─────────────────────────────────────────────────────────────────────────────

describe('panel: lo que necesita con las banderas puestas', () => {
  const reads = [
    'albums',
    'app',
    'calendars',
    'songs',
    'wordle',
    'jubileo',
    'activities',
    'profileConfig',
    'surveys',
    'surveyReports',
    'choirs',
    'choirSessions/coro-1',
    'playlistShares/1234',
    'notifications',
    'scheduledNotifications',
    'pushTokens',
  ];

  it.each(reads)('lee /%s', (path) => {
    expect(can(path, 'read', FLAGS_ON)).toBe(true);
  });

  const writes = [
    'albums',
    'calendars',
    'songs/data',
    'songs/updatedAt',
    'songs/version',
    'songs/tags',
    'songs/cantoralConfig/data/mode',
    'songs/cantoralConfig/updatedAt',
    'profileConfig',
    'wordle/daily-words',
    'wordle/updatedAt',
    'app/feedback',
    'app/updatedAt',
    `${EV}/horario`,
    `${EV}/_meta`,
    'activities/_meta',
    'jubileo/horario',
    'surveys/enc1',
    'surveys/_index',
    'surveyReports/congreso-x7k2pq',
    'choirs/coro-1',
    'playlistShares/1234',
    'choirSessions/coro-1',
    'notifications/n1',
    'scheduledNotifications/s1',
    `pushTokens/${DEVICE}`,
  ];

  it.each(writes)('escribe /%s', (path) => {
    expect(can(path, 'write', FLAGS_ON)).toBe(true);
  });

  it('NO lee la raíz — ni con las banderas puestas', () => {
    // Por eso JSONManager dejó de usar onValue('/'): conceder `.read` en la
    // raíz expondría /users entero (el diario de Contigo de todo el mundo).
    expect(can('/', 'read', FLAGS_ON)).toBe(false);
  });

  it('NO lee ni escribe /users (necesita auth real)', () => {
    expect(can('users', 'read', FLAGS_ON)).toBe(false);
    expect(can('users/alice/isAdmin', 'write', FLAGS_ON)).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// A DÓNDE VAMOS — con las banderas apagadas, lo privado queda cerrado.
// ─────────────────────────────────────────────────────────────────────────────

describe('banderas apagadas: lo que se cierra', () => {
  it('las respuestas dejan de leerse en bloque', () => {
    expect(can(`${EV}/evaluacion/respuestas`, 'read', FLAGS_OFF)).toBe(false);
    expect(can('surveys/enc1/respuestas', 'read', FLAGS_OFF)).toBe(false);
    expect(can('app/evaluations', 'read', FLAGS_OFF)).toBe(false);
    // …pero cada dispositivo sigue leyendo la suya.
    expect(
      can(`${EV}/evaluacion/respuestas/${DEVICE}`, 'read', FLAGS_OFF),
    ).toBe(true);
  });

  it('los informes públicos no se listan ni se escriben desde fuera', () => {
    expect(can('surveyReports', 'read', FLAGS_OFF)).toBe(false);
    expect(can('surveyReports/congreso-x7k2pq', 'write', FLAGS_OFF)).toBe(
      false,
    );
    expect(can('surveyReports/congreso-x7k2pq/data', 'read', FLAGS_OFF)).toBe(
      true,
    );
  });

  it('los tokens push dejan de ser enumerables', () => {
    expect(can('pushTokens', 'read', FLAGS_OFF)).toBe(false);
    expect(can(`pushTokens/${DEVICE}`, 'read', FLAGS_OFF)).toBe(true);
  });

  it('el contenido deja de ser escribible por cualquiera', () => {
    expect(can('albums', 'write', FLAGS_OFF)).toBe(false);
    expect(can('calendars', 'write', FLAGS_OFF)).toBe(false);
    expect(can('panuelo', 'write', FLAGS_OFF)).toBe(false);
    expect(can('profileConfig', 'write', FLAGS_OFF)).toBe(false);
    expect(can('songs/data', 'write', FLAGS_OFF)).toBe(false);
    expect(can('songs/cantoralConfig', 'write', FLAGS_OFF)).toBe(false);
    expect(can(`${EV}/horario`, 'write', FLAGS_OFF)).toBe(false);
    expect(can('surveys/enc1/data', 'write', FLAGS_OFF)).toBe(false);
    expect(can('notifications/n1', 'write', FLAGS_OFF)).toBe(false);
    expect(can('scheduledNotifications/s1', 'write', FLAGS_OFF)).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// DENEGACIONES QUE NO DEPENDEN DE NADA
// ─────────────────────────────────────────────────────────────────────────────

describe('siempre denegado', () => {
  it('borrar o leer de una sentada el área técnica del Cantoral', () => {
    expect(can('tecnica', 'read', FLAGS_ON)).toBe(false);
    for (const p of [
      'tecnica',
      'tecnica/inventario',
      'tecnica/inventario/piezas',
      'tecnica/historial/p1',
      'tecnica/montajes/datos',
      'tecnica/mapeos/lista',
      'tecnica/fallitos',
      'tecnica/aciertitos',
    ]) {
      expect(can(p, 'write', FLAGS_ON)).toBe(false);
    }
  });

  it('lo que solo publican el CI del cantoral y la consola', () => {
    expect(can('songs/packs', 'write', FLAGS_ON)).toBe(false);
    expect(can('songs/editor/url', 'write', FLAGS_ON)).toBe(false);
  });

  it('la raíz', () => {
    expect(can('/', 'read', FLAGS_ON)).toBe(false);
    expect(can('/', 'write', FLAGS_ON)).toBe(false);
  });

  it('/_config no se lee ni se escribe desde ningún cliente', () => {
    // Si se pudiera escribir, cualquiera se abriría los permisos solo.
    expect(can('_config', 'read', FLAGS_ON)).toBe(false);
    expect(can('_config/legacyPanelWrites', 'write', FLAGS_ON)).toBe(false);
    expect(can('_config/legacyPanelWrites', 'write', ALICE)).toBe(false);
  });

  it('/_config/cantoral: el panel pone la contraseña, nadie lee la huella', () => {
    const HASHES = '_config/cantoral/adminCodeHashes';
    const CODES = '_config/cantoral/adminCodes';
    // Con la bandera del panel: escribe la huella y la ficha; lee la ficha.
    expect(can(`${HASHES}/coco`, 'write', FLAGS_ON)).toBe(true);
    expect(isAllowed(rules, `${HASHES}/coco`, 'write', FLAGS_ON, true)).toBe(
      true,
    );
    expect(can(`${CODES}/coco`, 'write', FLAGS_ON)).toBe(true);
    expect(can(CODES, 'read', FLAGS_ON)).toBe(true);
    // La huella no se lee NUNCA (ni el panel), ni se machaca la lista entera.
    expect(can(HASHES, 'read', FLAGS_ON)).toBe(false);
    expect(can(`${HASHES}/coco`, 'read', FLAGS_ON)).toBe(false);
    expect(can(HASHES, 'write', FLAGS_ON)).toBe(false);
    // Quién entró y los intentos: solo la función (Admin SDK).
    expect(can('_config/cantoral/admins/alice', 'write', ALICE)).toBe(false);
    expect(can('_config/cantoral/admins', 'read', FLAGS_ON)).toBe(false);
    expect(can('_config/cantoral/adminAttempts/x', 'write', FLAGS_ON)).toBe(
      false,
    );
    // Abrir `cantoral` no abre las banderas de al lado.
    expect(can('_config/cantoral', 'write', FLAGS_ON)).toBe(false);
    expect(can('_config/legacyPanelWrites', 'write', FLAGS_ON)).toBe(false);
    // Sin la bandera, nada.
    expect(can(`${HASHES}/coco`, 'write', FLAGS_OFF)).toBe(false);
    expect(can(CODES, 'read', FLAGS_OFF)).toBe(false);
    expect(can(`${CODES}/coco`, 'write', NO_CONFIG)).toBe(false);
  });

  it('la sesión anónima del Cantoral lee su isAdmin pero no se lo pone', () => {
    const anon: RulesContext = { auth: { uid: 'anon-1' } };
    expect(can('users/anon-1/isAdmin', 'read', anon)).toBe(true);
    expect(can('users/anon-1/isAdmin', 'write', anon)).toBe(false);
    expect(can('users/otro/isAdmin', 'read', anon)).toBe(false);
  });

  it('las raíces no enumerables siguen sin serlo', () => {
    expect(can('playlistShares', 'read', FLAGS_ON)).toBe(false);
    expect(can('choirSessions', 'read', FLAGS_ON)).toBe(false);
    expect(can('playlistShares', 'write', FLAGS_ON)).toBe(false);
    expect(can('choirSessions', 'write', FLAGS_ON)).toBe(false);
    // /choirs SÍ es enumerable a propósito (la app lista los coros), pero la
    // raíz no se puede machacar de una sentada.
    expect(can('choirs', 'read', FLAGS_ON)).toBe(true);
    expect(can('choirs', 'write', FLAGS_ON)).toBe(false);
    // /montajes: el índice se lista; los datos, solo de uno en uno; y nada
    // se machaca de una sentada.
    expect(can('montajes', 'read', FLAGS_ON)).toBe(false);
    expect(can('montajes', 'write', FLAGS_ON)).toBe(false);
    expect(can('montajes/datos', 'read', FLAGS_ON)).toBe(false);
    expect(can('montajes/datos', 'write', FLAGS_ON)).toBe(false);
    expect(can('montajes/lista', 'write', FLAGS_ON)).toBe(false);
  });

  it('un path que no existe en las reglas queda bloqueado', () => {
    // Esto es lo que hacía EventHomeScreen con `__noop__/<slug>`: bajo las
    // reglas abiertas de hoy devolvía null, con estas es PERMISSION_DENIED en
    // cada render. Por eso se quitó el fetch en vez de añadirle una regla.
    expect(can('__noop__/horario/updatedAt', 'read', FLAGS_ON)).toBe(false);
    expect(can('cualquier/cosa/inventada', 'write', FLAGS_ON)).toBe(false);
  });

  it('el cantoral no se puede borrar desde la app aunque se lea', () => {
    expect(can('songs/ediciones', 'read', FLAGS_ON)).toBe(true);
    expect(can('songs', 'write', FLAGS_ON)).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// EL ESCENARIO DEL OLVIDO
// ─────────────────────────────────────────────────────────────────────────────

describe('sin sembrar /_config', () => {
  it('la app sigue funcionando entera', () => {
    expect(can('songs/data', 'read', NO_CONFIG)).toBe(true);
    expect(can(`${EV}/evaluacion/updatedAt`, 'write', NO_CONFIG)).toBe(true);
    expect(can(`pushTokens/${DEVICE}`, 'write', NO_CONFIG)).toBe(true);
    expect(can('choirs', 'read', NO_CONFIG)).toBe(true);
  });

  it('el panel se queda sin permisos (por eso hay que sembrarlo antes)', () => {
    expect(can('albums', 'write', NO_CONFIG)).toBe(false);
    expect(can('activities', 'read', NO_CONFIG)).toBe(false);
    expect(can('pushTokens', 'read', NO_CONFIG)).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// INTERCAMBIOS DEL PAÑUELO — `panueloTrades/<código>`
// (PLAN_PANUELO_INTERCAMBIOS.md §4.2; servicio: panueloTradeService.ts, que
// escribe SIEMPRE el nodo entero con una transacción)
// ─────────────────────────────────────────────────────────────────────────────

describe('panueloTrades', () => {
  const NOW = 1_800_000_000_000;
  const CODE = 'K7WQ4M';
  const PATH = `panueloTrades/${CODE}`;
  const ANA = { uid: 'ana' };
  const LUIS = { uid: 'luis' };
  const MARTA = { uid: 'marta' };

  const open = {
    code: CODE,
    status: 'open',
    createdAt: NOW,
    expiresAt: NOW + 600_000,
    offer: { uid: 'ana', name: 'Ana', itemId: 'pulsera-amistad' },
  };
  const proposed = {
    ...open,
    status: 'proposed',
    answer: { uid: 'luis', name: 'Luis', itemId: 'pulsera-camino' },
  };
  const accepted = { ...proposed, status: 'accepted' };

  /** ¿Puede `who` pasar el nodo de `data` a `newData` en el instante `now`? */
  const write = (
    who: { uid: string } | null,
    data: unknown,
    newData: unknown,
    now = NOW + 1000,
    path = PATH,
  ) =>
    isAllowed(
      rules,
      path,
      'write',
      { auth: who, data, newData, now },
      newData === null,
    );

  it('la raíz no se lee ni se escribe: no se listan intercambios ajenos', () => {
    expect(can('panueloTrades', 'read', { ...FLAGS_ON, auth: ANA })).toBe(
      false,
    );
    expect(can('panueloTrades', 'write', { ...FLAGS_ON, auth: ANA })).toBe(
      false,
    );
  });

  it('leer uno: con sesión sí, sin sesión no', () => {
    expect(can(PATH, 'read', { auth: LUIS })).toBe(true);
    expect(can(PATH, 'read', { auth: null })).toBe(false);
  });

  describe('crear', () => {
    it('quien figura como dueño, sí', () => {
      expect(write(ANA, null, open, NOW)).toBe(true);
    });
    it('a nombre de otra persona, no', () => {
      expect(write(LUIS, null, open, NOW)).toBe(false);
    });
    it('sin sesión, no', () => {
      expect(write(null, null, open, NOW)).toBe(false);
    });
    it('ya contestado, o en otro estado, no', () => {
      expect(write(ANA, null, proposed, NOW)).toBe(false);
      expect(write(ANA, null, { ...open, status: 'accepted' }, NOW)).toBe(
        false,
      );
    });
    it('con una caducidad de horas, no', () => {
      expect(
        write(ANA, null, { ...open, expiresAt: NOW + 3_600_000 }, NOW),
      ).toBe(false);
    });
    it('encima de uno vivo, no; de uno abandonado hace más de un día, sí', () => {
      const marta = { ...open, offer: { uid: 'marta', itemId: 'x' } };
      expect(write(MARTA, open, marta, NOW + 1000)).toBe(false);
      const later = NOW + 600_000 + 86_400_000 + 1;
      expect(
        write(MARTA, open, { ...marta, expiresAt: later + 600_000 }, later),
      ).toBe(true);
    });
    it('con un código que no es su clave, o con letras prohibidas, no', () => {
      expect(write(ANA, null, { ...open, code: 'AAAAAA' }, NOW)).toBe(false);
      const bad = 'K7WQ4O';
      expect(
        write(ANA, null, { ...open, code: bad }, NOW, `panueloTrades/${bad}`),
      ).toBe(false);
    });
    it('sin los campos de siempre, no', () => {
      const rest: Record<string, unknown> = { ...open };
      delete rest.createdAt;
      expect(write(ANA, null, rest, NOW)).toBe(false);
    });
  });

  describe('contestar', () => {
    it('otra persona, a tiempo: sí', () => {
      expect(write(LUIS, open, proposed)).toBe(true);
    });
    it('un regalo (sin `answer/itemId`): sí', () => {
      expect(write(LUIS, open, { ...proposed, answer: { uid: 'luis' } })).toBe(
        true,
      );
    });
    it('quien lo abrió, no', () => {
      expect(
        write(ANA, open, { ...proposed, answer: { uid: 'ana', itemId: 'y' } }),
      ).toBe(false);
    });
    it('a nombre de otro, no', () => {
      expect(write(MARTA, open, proposed)).toBe(false);
    });
    it('tarde, no', () => {
      expect(write(LUIS, open, proposed, NOW + 600_001)).toBe(false);
    });
    it('a uno ya contestado, no', () => {
      const marta = { ...proposed, answer: { uid: 'marta', itemId: 'z' } };
      expect(write(MARTA, proposed, marta)).toBe(false);
    });
    it('cambiando lo que ofreció Ana o la caducidad, no', () => {
      expect(
        write(LUIS, open, {
          ...proposed,
          offer: { ...open.offer, itemId: 'medalla-jubileo-2025' },
        }),
      ).toBe(false);
      expect(
        write(LUIS, open, { ...proposed, expiresAt: NOW + 9_999_999 }),
      ).toBe(false);
    });
  });

  describe('aceptar', () => {
    it('solo quien lo abrió', () => {
      expect(write(ANA, proposed, accepted)).toBe(true);
      expect(write(LUIS, proposed, accepted)).toBe(false);
      expect(write(MARTA, proposed, accepted)).toBe(false);
    });
    it('sin cambiar lo que le ofrecieron', () => {
      expect(
        write(ANA, proposed, {
          ...accepted,
          answer: { uid: 'luis', itemId: 'otra' },
        }),
      ).toBe(false);
    });
    it('aunque llegue un poco después de caducar (lo mira el móvil)', () => {
      expect(write(ANA, proposed, accepted, NOW + 601_000)).toBe(true);
    });
    it('uno sin contestar, no', () => {
      expect(write(ANA, open, { ...open, status: 'accepted' })).toBe(false);
    });
  });

  describe('cancelar', () => {
    const cancelled = { ...proposed, status: 'cancelled' };
    it('las dos partes, sí', () => {
      expect(write(ANA, proposed, cancelled)).toBe(true);
      expect(write(LUIS, proposed, cancelled)).toBe(true);
      expect(write(ANA, open, { ...open, status: 'cancelled' })).toBe(true);
    });
    it('un tercero, no', () => {
      expect(write(MARTA, proposed, cancelled)).toBe(false);
      // Ni colándose como respuesta en el mismo paso.
      expect(
        write(MARTA, open, {
          ...open,
          status: 'cancelled',
          answer: { uid: 'marta' },
        }),
      ).toBe(false);
    });
    it('uno ya aceptado, no', () => {
      expect(write(LUIS, accepted, { ...accepted, status: 'cancelled' })).toBe(
        false,
      );
    });
  });

  describe('borrar', () => {
    it('quien lo abrió, sí', () => {
      expect(write(ANA, accepted, null)).toBe(true);
    });
    it('un tercero, solo pasado un día de la caducidad', () => {
      expect(write(MARTA, open, null)).toBe(false);
      expect(write(LUIS, accepted, null)).toBe(false);
      expect(write(MARTA, open, null, NOW + 600_000 + 86_400_001)).toBe(true);
    });
    it('sin sesión, nunca', () => {
      expect(write(null, open, null, NOW + 999_999_999)).toBe(false);
    });
  });

  it('no depende de /_config: igual sin sembrarlo', () => {
    expect(
      isAllowed(rules, PATH, 'write', {
        ...NO_CONFIG,
        auth: ANA,
        data: null,
        newData: open,
        now: NOW,
      }),
    ).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// LECTURAS PARA SEGUIR CRECIENDO — `recursos/` (Contigo)
// ─────────────────────────────────────────────────────────────────────────────

describe('recursos (estantería de lecturas)', () => {
  const ITEM = 'recursos/items/r1';
  const propuesta = {
    tipo: 'libro',
    titulo: 'Libro',
    estado: 'propuesta',
    propuestoPor: { uid: 'alice', nombre: 'Alice' },
    createdAt: 1,
  };
  const oficial = { ...propuesta, estado: 'oficial' };
  const write = (
    auth: string | null,
    data: unknown,
    newData: unknown,
    admins: string[] = [],
  ) =>
    isAllowed(
      rules,
      ITEM,
      'write',
      {
        ...FLAGS_OFF,
        auth: auth ? { uid: auth } : null,
        admins,
        data,
        newData,
      },
      newData === null,
    );

  it('cualquiera con sesión propone, firmando con su uid', () => {
    expect(write('alice', null, propuesta)).toBe(true);
    expect(write('bob', null, propuesta)).toBe(false); // firma ajena
    expect(write(null, null, propuesta)).toBe(false); // sin sesión
  });

  it('nadie sin ser admin crea algo ya oficial', () => {
    expect(write('alice', null, oficial)).toBe(false);
    expect(write('alice', null, oficial, ['alice'])).toBe(true);
  });

  it('quien la propuso la edita o la quita mientras es propuesta', () => {
    expect(write('alice', propuesta, { ...propuesta, titulo: 'Otro' })).toBe(
      true,
    );
    expect(write('alice', propuesta, null)).toBe(true);
    // …pero no se la promociona a sí misma
    expect(write('alice', propuesta, oficial)).toBe(false);
    // …ni toca la de otro
    expect(write('bob', propuesta, null)).toBe(false);
  });

  it('una vez oficial, solo los admin', () => {
    expect(write('alice', oficial, null)).toBe(false);
    expect(write('carol', oficial, null, ['carol'])).toBe(true);
    expect(write('carol', propuesta, oficial, ['carol'])).toBe(true);
  });

  it('cada cual sus reacciones', () => {
    // Con las banderas apagadas: con ellas, el panel puede con todo.
    const alice = { ...FLAGS_OFF, auth: { uid: 'alice' } };
    expect(can('recursos/reacciones/r1/alice', 'write', alice)).toBe(true);
    expect(can('recursos/reacciones/r1/bob', 'write', alice)).toBe(false);
    expect(can('recursos/reacciones/r1/alice', 'write', FLAGS_OFF)).toBe(false);
  });

  it('la marca de cambio la puede tocar quien tenga sesión', () => {
    expect(
      can('recursos/updatedAt', 'write', { ...FLAGS_OFF, auth: { uid: 'a' } }),
    ).toBe(true);
    expect(can('recursos/updatedAt', 'write', FLAGS_OFF)).toBe(false);
  });

  it('las frases del día solo las escribe el panel', () => {
    expect(can('frases/data', 'write', ALICE)).toBe(true); // banderas puestas
    expect(
      can('frases/data', 'write', { ...FLAGS_OFF, auth: { uid: 'alice' } }),
    ).toBe(false);
  });
});
