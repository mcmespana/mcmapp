#!/usr/bin/env node
/**
 * Prueba `database.rules.json` contra el EMULADOR de la Realtime Database.
 * Nunca toca la base de datos de verdad: si no hay emulador, se niega.
 *
 *   npm run test:reglas            # arranca el emulador, prueba y lo apaga
 *
 * Complementa a `__tests__/databaseRules.test.ts` (rápido, sin Java, pero con
 * un evaluador propio): aquí las reglas las ejecuta el motor de Firebase, con
 * datos con forma real, así que también se prueban los `.validate`.
 *
 * Cada caso se repite en tres mundos: con las banderas de `/_config`
 * encendidas (el día del despliegue), apagadas (el panel con login) y sin
 * sembrar (el olvido). `cuando` dice en cuáles se tiene que permitir:
 *   SIEMPRE · BANDERA (solo con ellas encendidas) · NUNCA
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
if (!HOST || !/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(HOST)) {
  console.error(
    'Sin emulador local no se prueba nada. Usa: npm run test:reglas',
  );
  process.exit(2);
}

const RULES =
  process.argv[2] ??
  path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    '..',
    'database.rules.json',
  );

const SIEMPRE = 'siempre';
const BANDERA = 'bandera';
const NUNCA = 'nunca';

const now = Date.now();
const EV = 'activities/visitapapa26';
const respuesta = {
  answers: { q1: 4 },
  deviceId: 'dev-1',
  timestamp: now,
  userName: 'Prueba',
};
const cancion = { title: 'Canción', filename: '01_cancion.cho', category: 'a' };
const compartida = {
  v: 2,
  name: 'Misa',
  songs: [cancion],
  createdAt: now,
  expiresAt: now + 1e9,
};
const recurso = {
  tipo: 'libro',
  titulo: 'Libro',
  estado: 'propuesta',
  propuestoPor: { uid: 'ana', nombre: 'Ana' },
  createdAt: now,
};
const huella = 'a'.repeat(64);

/** [quién lo hace, operación, ruta, dato, sesión, cuándo se permite] */
const CASOS = [
  // ── MCM App, sin sesión ──────────────────────────────────────────────────
  ['app · cantoral', 'get', 'songs/data', null, null, SIEMPRE],
  ['app · etiquetas', 'get', 'songs/tags/data', null, null, SIEMPRE],
  [
    'app · dirección del editor',
    'get',
    'songs/editor/url',
    null,
    null,
    SIEMPRE,
  ],
  ['app · álbumes', 'get', 'albums/data', null, null, SIEMPRE],
  ['app · calendarios', 'get', 'calendars/data', null, null, SIEMPRE],
  [
    'app · calendarios precacheados',
    'get',
    'calendarEvents/meta',
    null,
    null,
    SIEMPRE,
  ],
  ['app · perfiles', 'get', 'profileConfig/data', null, null, SIEMPRE],
  ['app · lecturas', 'get', 'seccion_oracion/lecturas', null, null, SIEMPRE],
  ['app · frases', 'get', 'frases/data', null, null, SIEMPRE],
  ['app · estantería', 'get', 'recursos', null, null, SIEMPRE],
  ['app · pañuelo', 'get', 'panuelo/data', null, null, SIEMPRE],
  ['app · avisos', 'get', 'notifications', null, null, SIEMPRE],
  ['app · evento activo', 'get', 'activities/_meta/data', null, null, SIEMPRE],
  ['app · cabecera del evento', 'get', `${EV}/_meta`, null, null, SIEMPRE],
  ['app · horario', 'get', `${EV}/horario/data`, null, null, SIEMPRE],
  ['app · Jubileo', 'get', 'jubileo/materiales/data', null, null, SIEMPRE],
  ['app · muro', 'get', `${EV}/compartiendo/data`, null, null, SIEMPRE],
  [
    'app · su evaluación',
    'get',
    `${EV}/evaluacion/respuestas/dev-1`,
    null,
    null,
    SIEMPRE,
  ],
  [
    'app · índice de encuestas',
    'get',
    'surveys/_index/data',
    null,
    null,
    SIEMPRE,
  ],
  ['app · encuesta', 'get', 'surveys/e1/data', null, null, SIEMPRE],
  [
    'app · evaluación de la app',
    'get',
    'app/evaluationConfig/data',
    null,
    null,
    SIEMPRE,
  ],
  ['app · wordle', 'get', 'wordle/daily-words', null, null, SIEMPRE],
  ['app · su token', 'get', 'pushTokens/tok-1', null, null, SIEMPRE],
  [
    'app · registrar token',
    'put',
    'pushTokens/tok-1',
    { token: 'ExponentPushToken[x]', platform: 'ios', lastActive: 'x' },
    null,
    SIEMPRE,
  ],
  [
    'app · latido del token',
    'patch',
    'pushTokens/tok-1',
    { lastActive: 'y', topics: { general: true } },
    null,
    SIEMPRE,
  ],
  [
    'app · sugerir canción',
    'put',
    'songs/solicitudes/-N1',
    { title: 'X', author: 'Y', timestamp: now },
    null,
    SIEMPRE,
  ],
  [
    'app · avisar de un fallo',
    'put',
    'songs/fallitos/entrada/Titulo/-N1',
    { description: 'x', timestamp: now },
    null,
    SIEMPRE,
  ],
  [
    'app · edición (≤ 2.7.0)',
    'put',
    'songs/ediciones/-N1',
    { filename: 'x', status: 'applied' },
    null,
    SIEMPRE,
  ],
  [
    'app · reflexión',
    'patch',
    `${EV}/compartiendo`,
    { 'data/-N1': { contenido: 'x' }, updatedAt: String(now) },
    null,
    SIEMPRE,
  ],
  [
    'app · reflexión (Jubileo)',
    'patch',
    'jubileo/compartiendo',
    { 'data/-N1': { contenido: 'x' }, updatedAt: String(now) },
    null,
    SIEMPRE,
  ],
  [
    'app · evaluación del evento',
    'put',
    `${EV}/evaluacion/respuestas/dev-1`,
    respuesta,
    null,
    SIEMPRE,
  ],
  [
    'app · su marca de cambio',
    'put',
    `${EV}/evaluacion/updatedAt`,
    String(now),
    null,
    SIEMPRE,
  ],
  [
    'app · encuesta',
    'put',
    'surveys/e1/respuestas/dev-1',
    respuesta,
    null,
    SIEMPRE,
  ],
  [
    'app · su marca de cambio',
    'put',
    'surveys/e1/updatedAt',
    now,
    null,
    SIEMPRE,
  ],
  [
    'app · evaluación de la app',
    'put',
    'app/evaluations/dev-1',
    respuesta,
    null,
    SIEMPRE,
  ],
  [
    'app · opinión',
    'put',
    'app/feedback/bug/-N1',
    { text: 'x', timestamp: now },
    null,
    SIEMPRE,
  ],
  [
    'app · partida de wordle',
    'put',
    'wordle/2026-12-26/1/-N1',
    { userId: 'u', tries: 3 },
    null,
    SIEMPRE,
  ],

  // ── Coros, playlists y directo (las dos apps) ────────────────────────────
  [
    'coros · subir playlist',
    'put',
    'playlistShares/1234',
    compartida,
    null,
    SIEMPRE,
  ],
  [
    'coros · leerla con su código',
    'get',
    'playlistShares/1234',
    null,
    null,
    SIEMPRE,
  ],
  [
    'coros · cambiar el código',
    'patch',
    'playlistShares',
    { 1234: null, 5678: compartida },
    null,
    SIEMPRE,
  ],
  [
    'coros · caducidad que no es número',
    'put',
    'playlistShares/1234/expiresAt',
    'mañana',
    null,
    NUNCA,
  ],
  [
    'coros · crear coro',
    'put',
    'choirs/coro-1',
    { v: 1, name: 'Coro', nameKey: 'coro', createdAt: now },
    null,
    SIEMPRE,
  ],
  ['coros · listarlos', 'get', 'choirs', null, null, SIEMPRE],
  [
    'coros · colgar playlist',
    'patch',
    'choirs/coro-1',
    {
      'playlists/5678': { code: '5678', name: 'Misa' },
      'log/20261226_5678': { at: now },
      updatedAt: now,
    },
    null,
    SIEMPRE,
  ],
  [
    'coros · directo anunciado',
    'put',
    'choirs/coro-1/live',
    { key: 'coro-1', at: now },
    null,
    SIEMPRE,
  ],
  [
    'coros · repertorio de evento',
    'put',
    'choirs/coro-1/repertorios/r1',
    { title: 'x', items: [] },
    null,
    SIEMPRE,
  ],
  ['coros · nombre vacío', 'put', 'choirs/coro-1/name', '', null, NUNCA],
  ['coros · vaciar el directorio', 'delete', 'choirs', null, null, NUNCA],
  [
    'directo · abrir',
    'put',
    'choirSessions/coro-1',
    { v: 1, playlist: [cancion], createdAt: now, expiresAt: now + 1e7 },
    null,
    SIEMPRE,
  ],
  [
    'directo · estado',
    'put',
    'choirSessions/coro-1/state',
    { sessionId: 's', seq: 2 },
    null,
    SIEMPRE,
  ],
  [
    'directo · presencia',
    'put',
    'choirSessions/coro-1/presence/dev-1',
    { app: 'cantoral', at: now },
    null,
    SIEMPRE,
  ],
  ['directo · cerrar', 'delete', 'choirSessions/coro-1', null, null, SIEMPRE],

  // ── MCM Cantoral ─────────────────────────────────────────────────────────
  [
    'cantoral · configuración',
    'get',
    'songs/cantoralConfig',
    null,
    null,
    SIEMPRE,
  ],
  ['cantoral · repertorios', 'get', 'songs/packs', null, null, SIEMPRE],
  ['técnica · inventario', 'get', 'tecnica/inventario', null, null, SIEMPRE],
  [
    'técnica · historial de una pieza',
    'get',
    'tecnica/historial/p1',
    null,
    null,
    SIEMPRE,
  ],
  [
    'técnica · índice de montajes',
    'get',
    'tecnica/montajes/lista',
    null,
    null,
    SIEMPRE,
  ],
  [
    'técnica · un montaje',
    'get',
    'tecnica/montajes/datos/m1',
    null,
    null,
    SIEMPRE,
  ],
  [
    'técnica · índice de mapeos',
    'get',
    'tecnica/mapeos/lista',
    null,
    null,
    SIEMPRE,
  ],
  ['técnica · un mapeo', 'get', 'tecnica/mapeos/datos/x1', null, null, SIEMPRE],
  ['técnica · fallitos', 'get', 'tecnica/fallitos', null, null, SIEMPRE],
  ['técnica · aciertitos', 'get', 'tecnica/aciertitos', null, null, SIEMPRE],
  [
    'técnica · cola del inventario',
    'patch',
    'tecnica',
    {
      'inventario/piezas/p1': { f: 'f1', u: now },
      'inventario/revisiones/r1/m/p1': true,
      'inventario/salidas/s1': { u: now },
      'historial/p1/h1': { t: 'x', at: now },
    },
    null,
    SIEMPRE,
  ],
  [
    'técnica · borrar una pieza',
    'patch',
    'tecnica',
    { 'inventario/piezas/p1': null },
    null,
    SIEMPRE,
  ],
  [
    'técnica · cola de montajes',
    'patch',
    'tecnica/montajes',
    {
      'lista/m1': { title: 'VS', updatedAt: now },
      'datos/m1': { items: { a: 1 } },
    },
    null,
    SIEMPRE,
  ],
  [
    'técnica · marcar en un montaje',
    'patch',
    'tecnica/montajes',
    {
      'datos/m1/marks/ida/a': now,
      'lista/m1/updatedAt': now,
      'lista/m1/pct': 10,
    },
    null,
    SIEMPRE,
  ],
  [
    'técnica · borrar un montaje',
    'patch',
    'tecnica/montajes',
    { 'lista/m1': null, 'datos/m1': null },
    null,
    SIEMPRE,
  ],
  [
    'técnica · cola de mapeos',
    'patch',
    'tecnica/mapeos',
    { 'lista/x1': { title: 'VS' }, 'datos/x1/est/c1': { ok: now } },
    null,
    SIEMPRE,
  ],
  [
    'técnica · fallito',
    'patch',
    'tecnica/fallitos',
    { f1: { y: 2026, t: 'x', at: now, o: now }, 'f0/d': true },
    null,
    SIEMPRE,
  ],
  [
    'técnica · aciertito',
    'patch',
    'tecnica/aciertitos',
    { a1: { y: 2026, t: 'x', at: now }, 'a0/t': 'y' },
    null,
    SIEMPRE,
  ],
  ['técnica · leerlo todo de golpe', 'get', 'tecnica', null, null, NUNCA],
  ['técnica · borrarlo todo', 'delete', 'tecnica', null, null, NUNCA],
  [
    'técnica · borrar el inventario',
    'delete',
    'tecnica/inventario',
    null,
    null,
    NUNCA,
  ],
  [
    'técnica · borrar todas las piezas',
    'delete',
    'tecnica/inventario/piezas',
    null,
    null,
    NUNCA,
  ],
  [
    'técnica · borrar todos los montajes',
    'delete',
    'tecnica/montajes/datos',
    null,
    null,
    NUNCA,
  ],
  [
    'técnica · borrar la lista de fallitos',
    'delete',
    'tecnica/fallitos',
    null,
    null,
    NUNCA,
  ],

  // ── Con sesión ───────────────────────────────────────────────────────────
  ['sesión · mi nodo', 'get', 'users/ana', null, 'ana', SIEMPRE],
  [
    'sesión · mi diario',
    'put',
    'users/ana/contigo/habits/2026-12-26',
    { rezar: true },
    'ana',
    SIEMPRE,
  ],
  [
    'sesión · mi perfil',
    'patch',
    'users/ana',
    { 'meta/lastLogin': now, 'profile/name': 'Ana' },
    'ana',
    SIEMPRE,
  ],
  [
    'sesión · ¿soy administrador?',
    'get',
    'users/ana/isAdmin',
    null,
    'ana',
    SIEMPRE,
  ],
  [
    'sesión · hacerme administrador',
    'put',
    'users/ana/isAdmin',
    true,
    'ana',
    NUNCA,
  ],
  [
    'sesión · hacerme administrador de paso',
    'patch',
    'users/ana',
    { isAdmin: true },
    'ana',
    NUNCA,
  ],
  [
    'sesión · el diario de otra persona',
    'get',
    'users/luis/contigo',
    null,
    'ana',
    NUNCA,
  ],
  [
    'sesión · proponer lectura',
    'patch',
    '',
    { 'recursos/items/r9': recurso, 'recursos/updatedAt': now },
    'ana',
    SIEMPRE,
  ],
  [
    'sesión · mi «me gusta»',
    'put',
    'recursos/reacciones/r1/ana/gusta',
    true,
    'ana',
    SIEMPRE,
  ],
  ['sesión · borrar mi cuenta', 'delete', 'users/ana', null, 'ana', SIEMPRE],
  [
    'anónimo · el diario de alguien',
    'get',
    'users/ana/contigo',
    null,
    null,
    NUNCA,
  ],
  ['anónimo · todos los usuarios', 'get', 'users', null, null, NUNCA],

  // ── MCM Panel ────────────────────────────────────────────────────────────
  [
    'panel · Navidad',
    'patch',
    'songs/cantoralConfig',
    {
      'data/mode': 'navidad',
      'data/event/title': 'VS',
      'data/event/packs': [],
      updatedAt: now,
    },
    null,
    BANDERA,
  ],
  [
    'panel · Revisión del Cantoral',
    'patch',
    'songs/cantoralConfig',
    {
      'data/review': { enabled: true, tag: 'consolacion', since: now },
      updatedAt: now,
    },
    null,
    BANDERA,
  ],
  [
    'panel · contraseña de edición',
    'patch',
    '_config/cantoral',
    {
      'adminCodes/x': { label: 'X', createdAt: now },
      'adminCodeHashes/x': huella,
    },
    null,
    BANDERA,
  ],
  [
    'panel · leer sus nombres',
    'get',
    '_config/cantoral/adminCodes',
    null,
    null,
    BANDERA,
  ],
  [
    'panel · leer las huellas',
    'get',
    '_config/cantoral/adminCodeHashes',
    null,
    null,
    NUNCA,
  ],
  [
    'panel · álbumes',
    'put',
    'albums',
    { data: [], updatedAt: 'x' },
    null,
    BANDERA,
  ],
  [
    'panel · calendarios',
    'put',
    'calendars',
    { data: [], updatedAt: 'x' },
    null,
    BANDERA,
  ],
  [
    'panel · perfiles',
    'put',
    'profileConfig',
    { data: { a: 1 }, updatedAt: 'x' },
    null,
    BANDERA,
  ],
  [
    'panel · evento, varias rutas',
    'patch',
    '',
    {
      [`${EV}/horario`]: { data: [], updatedAt: 'x' },
      [`${EV}/_meta/title`]: 'x',
      'activities/updatedAt': 'x',
    },
    null,
    BANDERA,
  ],
  [
    'panel · opiniones',
    'patch',
    '',
    { 'app/feedback': { bug: 1 }, 'app/updatedAt': 'x' },
    null,
    BANDERA,
  ],
  [
    'panel · encuesta',
    'patch',
    'surveys/e1',
    { data: { title: 'x' }, updatedAt: now },
    null,
    BANDERA,
  ],
  ['panel · respuestas en bloque', 'get', 'surveys', null, null, BANDERA],
  [
    'panel · informe',
    'patch',
    'surveyReports/informe-x',
    { data: { a: 1 }, updatedAt: now },
    null,
    BANDERA,
  ],
  [
    'cualquiera · informe con su enlace',
    'get',
    'surveyReports/informe-x/data',
    null,
    null,
    SIEMPRE,
  ],
  [
    'panel · fecha de una playlist',
    'patch',
    'choirs/coro-1',
    { 'playlists/5678/date': now, updatedAt: now },
    null,
    SIEMPRE,
  ],
  ['panel · borrar un coro', 'delete', 'choirs/coro-1', null, null, SIEMPRE],
  [
    'panel · avisos (sin credencial)',
    'put',
    'notifications/n1',
    { title: 'x' },
    null,
    BANDERA,
  ],
  [
    'panel · programadas (sin credencial)',
    'get',
    'scheduledNotifications',
    null,
    null,
    BANDERA,
  ],
  [
    'panel · lista de móviles (sin credencial)',
    'get',
    'pushTokens',
    null,
    null,
    BANDERA,
  ],

  // ── Editor web (sin llave, por REST). Los coros y las playlists, en los dos
  // sentidos. Lo del `if-match` no cambia lo que miran las reglas ───────────
  ['editor · todos los coros', 'get', 'choirs', null, null, SIEMPRE],
  ['editor · una playlist', 'get', 'playlistShares/1234', null, null, SIEMPRE],
  [
    'editor · playlist que no caduca',
    'put',
    'playlistShares/1234',
    { ...compartida, expiresAt: 4102444800000 },
    null,
    SIEMPRE,
  ],
  [
    'editor · borrar una playlist',
    'delete',
    'playlistShares/1234',
    null,
    null,
    SIEMPRE,
  ],
  [
    'editor · un coro, varias cosas a la vez',
    'patch',
    'choirs/coro-1',
    {
      name: 'Coro',
      nameKey: 'coro',
      v: 1,
      createdAt: now,
      createdBy: { deviceId: 'web', name: 'Ana' },
      updatedAt: now,
      'playlists/5678': { code: '5678', name: 'Misa', createdAt: now },
      'log/2026-12-26-5678': { songs: ['a'], at: now },
      'repertorios/r1': { title: 'R', items: [{ type: 'song' }] },
    },
    null,
    SIEMPRE,
  ],
  ['editor · borrar un coro', 'delete', 'choirs/coro-1', null, null, SIEMPRE],
  [
    'editor · cerrar un directo',
    'delete',
    'choirSessions/coro-1',
    null,
    null,
    SIEMPRE,
  ],
  [
    'editor · avisa de una versión nueva',
    'put',
    'songs/version',
    '345',
    null,
    BANDERA,
  ],
  ['2.8 · escucha la versión', 'get', 'songs/version', null, null, SIEMPRE],
  [
    'editor · configuración del Cantoral',
    'put',
    'songs/cantoralConfig',
    { updatedAt: now, data: { mode: 'normal' } },
    null,
    BANDERA,
  ],
  [
    'editor · quitar la configuración',
    'delete',
    'songs/cantoralConfig',
    null,
    null,
    BANDERA,
  ],
  [
    'editor · caducidad de una contraseña y borrar otra',
    'patch',
    '_config/cantoral',
    {
      'adminCodes/x/expiresAt': now,
      'adminCodes/y': null,
      'adminCodeHashes/y': null,
    },
    null,
    BANDERA,
  ],
  [
    'editor · devolver un fallito a la cola',
    'put',
    'songs/fallitos/-N1',
    { titulo: 'x', timestamp: now },
    null,
    SIEMPRE,
  ],
  [
    'cualquiera · una versión enorme',
    'put',
    'songs/version',
    'x'.repeat(65),
    null,
    NUNCA,
  ],

  // ── Versiones antiguas de MCM App (hoy siguen en uso desde la 2.0.0) ─────
  [
    '2.0.0 · evaluación, nodo entero',
    'get',
    `${EV}/evaluacion`,
    null,
    null,
    BANDERA,
  ],
  ['2.0.0 · encuesta, nodo entero', 'get', 'surveys/e1', null, null, BANDERA],
  ['2.0.0 · horario, nodo entero', 'get', `${EV}/horario`, null, null, SIEMPRE],
  ['2.0.0 · cantoral, nodo entero', 'get', 'songs', null, null, SIEMPRE],
  [
    '≤ 2.5.0 · marca de cambio al sugerir',
    'put',
    'songs/updatedAt',
    String(now),
    null,
    BANDERA,
  ],

  // ── Lo que nadie puede ───────────────────────────────────────────────────
  ['cualquiera · la base entera', 'get', '', null, null, NUNCA],
  ['cualquiera · borrar la base', 'delete', '', null, null, NUNCA],
  ['cualquiera · los interruptores', 'get', '_config', null, null, NUNCA],
  [
    'cualquiera · encenderlos',
    'put',
    '_config/legacyPanelWrites',
    true,
    null,
    NUNCA,
  ],
  [
    'cualquiera · nombrarse admin del Cantoral',
    'put',
    '_config/cantoral/admins/ana',
    { at: now },
    'ana',
    NUNCA,
  ],
  ['cualquiera · listar playlists', 'get', 'playlistShares', null, null, NUNCA],
  ['cualquiera · listar sesiones', 'get', 'choirSessions', null, null, NUNCA],
  [
    'cualquiera · la copia de las reglas de antes',
    'get',
    '_config/reglas',
    null,
    null,
    NUNCA,
  ],
  ['cualquiera · un nodo inventado', 'put', 'loquesea', 1, null, NUNCA],
  [
    'cualquiera · lecturas',
    'put',
    'seccion_oracion/lecturas/2026-12-26',
    { x: 1 },
    null,
    NUNCA,
  ],
  [
    'cualquiera · repertorios publicados',
    'put',
    'songs/packs',
    { x: 1 },
    null,
    NUNCA,
  ],
  [
    'cualquiera · dirección del editor',
    'put',
    'songs/editor/url',
    'https://x',
    null,
    NUNCA,
  ],
];

/** Lo que hay en la base antes de cada caso. */
const semilla = (config) => ({
  ...(config ? { _config: config } : {}),
  songs: { data: { a: { songs: [cancion] } }, updatedAt: 'x' },
  users: {
    ana: { contigo: { habits: { d: 1 } } },
    luis: { contigo: { habits: { d: 1 } } },
  },
  tecnica: {
    inventario: { piezas: { p1: { f: 'f1' } } },
    fallitos: { f0: { t: 'x' } },
    aciertitos: { a0: { t: 'x' } },
    montajes: { lista: { m1: { title: 'x' } }, datos: { m1: { a: 1 } } },
  },
  choirs: { 'coro-1': { name: 'Coro' } },
  playlistShares: { 1234: compartida },
});

const MUNDOS = [
  [
    'banderas encendidas',
    { legacyPanelWrites: true, legacyNotificationsOpen: true },
    [SIEMPRE, BANDERA],
  ],
  [
    'banderas apagadas',
    { legacyPanelWrites: false, legacyNotificationsOpen: false },
    [SIEMPRE],
  ],
  ['sin sembrar /_config', null, [SIEMPRE]],
];

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
/** Pase sin firmar: solo lo acepta el emulador. */
const pase = (uid) =>
  `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
    sub: uid,
    user_id: uid,
    aud: 'demo-mcm',
    iss: 'https://securetoken.google.com/demo-mcm',
    iat: Math.floor(now / 1000),
    exp: Math.floor(now / 1000) + 3600,
    firebase: { sign_in_provider: 'custom', identities: {} },
  })}.`;

async function pedir(ns, op, ruta, dato, { admin = false, uid = null } = {}) {
  const url = new URL(`http://${HOST}/${ruta}.json`);
  url.searchParams.set('ns', ns);
  if (uid) url.searchParams.set('auth', pase(uid));
  const res = await fetch(url, {
    method: op.toUpperCase(),
    headers: admin ? { Authorization: 'Bearer owner' } : {},
    body: op === 'get' || op === 'delete' ? undefined : JSON.stringify(dato),
  });
  return { status: res.status, texto: await res.text() };
}

let mal = 0;
for (const [i, [mundo, config, permitidos]] of MUNDOS.entries()) {
  const ns = `reglas-${process.pid}-${i}`;
  const puesta = await fetch(`http://${HOST}/.settings/rules.json?ns=${ns}`, {
    method: 'PUT',
    headers: { Authorization: 'Bearer owner' },
    body: fs.readFileSync(RULES, 'utf8'),
  });
  if (!puesta.ok) {
    console.error('Firebase no acepta las reglas:', await puesta.text());
    process.exit(1);
  }
  let bien = 0;
  for (const [quien, op, ruta, dato, uid, cuando] of CASOS) {
    const s = await pedir(ns, 'put', '', semilla(config), { admin: true });
    if (s.status !== 200) throw new Error(`semilla: ${s.texto}`);
    const r = await pedir(ns, op, ruta, dato, { uid });
    if (r.status !== 200 && !/permission.denied/i.test(r.texto)) {
      throw new Error(`${quien} (${op} /${ruta}): ${r.status} ${r.texto}`);
    }
    const permitido = r.status === 200;
    if (permitido === permitidos.includes(cuando)) bien += 1;
    else {
      mal += 1;
      console.error(
        `✗ [${mundo}] ${quien}: ${op} /${ruta} → ${permitido ? 'permitido' : 'denegado'}`,
      );
    }
  }
  console.log(`${mundo}: ${bien} de ${CASOS.length} como se espera`);
}
process.exit(mal ? 1 : 0);
