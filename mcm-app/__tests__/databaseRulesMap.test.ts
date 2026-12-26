/**
 * El mapa COMPLETO de `database.rules.json`: por dónde se empieza a poder leer
 * y escribir, según quién. `databaseRules.test.ts` mira paths sueltos; aquí se
 * recorren TODOS los nodos, así que una regla abierta de más se ve aunque
 * nadie se acordara de ese nodo.
 *
 * Si este test cae porque has abierto algo a propósito, añádelo a su lista (y a
 * la tabla de `docs/SEGURIDAD.md`). Si no te suena, has abierto datos de
 * alguien: revísalo antes de tocar la lista.
 */
import {
  isAllowed,
  loadRules,
  type RuleNode,
  type RulesContext,
} from './helpers/rulesEngine';

const rules = loadRules();
type Op = 'read' | 'write';

/** Los nodos donde EMPIEZA el permiso (lo de debajo lo hereda), con sus `$`. */
function opensAt(op: Op, ctx: RulesContext): string[] {
  const out: string[] = [];
  const walk = (node: RuleNode, path: string[]) => {
    if (isAllowed(rules, path.join('/'), op, ctx)) {
      out.push(path.join('/') || '/');
      return;
    }
    for (const [key, child] of Object.entries(node)) {
      if (typeof child === 'object') walk(child, [...path, key]);
    }
  };
  walk(rules, []);
  return out.sort();
}

const flags = (panel: boolean, notifications: boolean) => ({
  legacyPanelWrites: panel,
  legacyNotificationsOpen: notifications,
});
const ANON: RulesContext = { auth: null, config: flags(false, false) };
/** Alguien con sesión que no es dueño de nada ni administra. */
const STRANGER: RulesContext = { ...ANON, auth: { uid: 'otra-persona' } };

const PUBLIC_READ = [
  'activities/$event/$section',
  'activities/$event/_meta',
  'activities/$event/compartiendo',
  'activities/$event/evaluacion/data',
  'activities/$event/evaluacion/hidden',
  'activities/$event/evaluacion/respuestas/$deviceId',
  'activities/$event/evaluacion/updatedAt',
  'activities/_meta',
  'albums',
  'app/evaluationConfig',
  'app/evaluations/$deviceId',
  'app/updatedAt',
  'calendarEvents',
  'calendars',
  'choirSessions/$code',
  'choirs',
  'frases',
  'jubileo/$section',
  'jubileo/compartiendo',
  'jubileo/evaluacion/data',
  'jubileo/evaluacion/hidden',
  'jubileo/evaluacion/respuestas/$deviceId',
  'jubileo/evaluacion/updatedAt',
  'montajes/datos/$id',
  'montajes/lista',
  'notifications',
  'panuelo',
  'playlistShares/$code',
  'profileConfig',
  'pushTokens/$tokenId',
  'recursos',
  'seccion_oracion',
  'songs',
  'surveyReports/$slug',
  'surveys/$surveyId/data',
  'surveys/$surveyId/hidden',
  'surveys/$surveyId/respuestas/$deviceId',
  'surveys/$surveyId/updatedAt',
  'surveys/_index',
  // Área técnica de MCM Cantoral: la app no tiene inicio de sesión.
  'tecnica/aciertitos',
  'tecnica/fallitos',
  'tecnica/historial/$pieza',
  'tecnica/inventario',
  'tecnica/mapeos/datos/$id',
  'tecnica/mapeos/lista',
  'tecnica/montajes/datos/$id',
  'tecnica/montajes/lista',
  'wordle',
];

const PUBLIC_WRITE = [
  'activities/$event/compartiendo/data',
  'activities/$event/compartiendo/updatedAt',
  'activities/$event/evaluacion/respuestas/$deviceId',
  'activities/$event/evaluacion/updatedAt',
  'app/evaluations/$deviceId',
  'app/feedback',
  'choirSessions/$code',
  'choirs/$choirId',
  'jubileo/compartiendo/data',
  'jubileo/compartiendo/updatedAt',
  'jubileo/evaluacion/respuestas/$deviceId',
  'jubileo/evaluacion/updatedAt',
  'montajes/datos/$id',
  'montajes/lista/$id',
  'playlistShares/$code',
  'pushTokens/$tokenId',
  'songs/ediciones',
  'songs/fallitos',
  'songs/solicitudes',
  'surveys/$surveyId/respuestas/$deviceId',
  'surveys/$surveyId/updatedAt',
  // Área técnica: elemento a elemento, nunca una rama entera de golpe.
  'tecnica/aciertitos/$id',
  'tecnica/fallitos/$id',
  'tecnica/historial/$pieza/$entrada',
  'tecnica/inventario/$tipo/$id',
  'tecnica/mapeos/datos/$id',
  'tecnica/mapeos/lista/$id',
  'tecnica/montajes/datos/$id',
  'tecnica/montajes/lista/$id',
  'wordle/$date',
  'wordle/stats',
  'wordle/users',
];

describe('con las banderas apagadas', () => {
  it('sin sesión se lee esto y nada más', () => {
    expect(opensAt('read', ANON)).toEqual(PUBLIC_READ);
  });

  it('sin sesión se escribe esto y nada más', () => {
    expect(opensAt('write', ANON)).toEqual(PUBLIC_WRITE);
  });

  it('tener sesión no abre nada de otra persona', () => {
    const extra = (op: Op, base: string[]) =>
      opensAt(op, STRANGER).filter((p) => !base.includes(p));
    expect(extra('read', PUBLIC_READ)).toEqual(['panueloTrades/$code']);
    expect(extra('write', PUBLIC_WRITE)).toEqual(['recursos/updatedAt']);
  });
});

describe('cada bandera abre lo suyo y no lo de la otra', () => {
  const opened = (op: Op, config: ReturnType<typeof flags>) => {
    const base = op === 'read' ? PUBLIC_READ : PUBLIC_WRITE;
    return opensAt(op, { ...STRANGER, config }).filter(
      (p) =>
        !base.includes(p) &&
        p !== 'panueloTrades/$code' &&
        p !== 'recursos/updatedAt',
    );
  };

  it('la de notificaciones', () => {
    expect(opened('read', flags(false, true))).toEqual([
      'pushTokens',
      'scheduledNotifications',
    ]);
    expect(opened('write', flags(false, true))).toEqual([
      'notifications',
      'scheduledNotifications',
    ]);
  });

  it('la del panel: contenido, nunca avisos ni datos de personas', () => {
    expect(opened('read', flags(true, false))).toEqual([
      '_config/cantoral/adminCodes',
      'activities',
      'app',
      'jubileo',
      'surveyReports',
      'surveys',
    ]);
    expect(opened('write', flags(true, false))).toEqual([
      '_config/cantoral/adminCodeHashes/$id',
      '_config/cantoral/adminCodes',
      'activities',
      'albums',
      'app/evaluationConfig',
      'app/updatedAt',
      'calendars',
      'frases',
      'jubileo',
      'panuelo',
      'profileConfig',
      'recursos',
      'songs/cantoralConfig',
      'songs/data',
      'songs/hidden',
      'songs/tags',
      'songs/updatedAt',
      'songs/version',
      'surveyReports',
      'surveys',
      'wordle/daily-words',
      'wordle/updatedAt',
    ]);
  });
});
