// services/comunica/eventAccess.ts
//
// ¿Puede la persona entrar en un evento restringido de la app? Pregunta a
// `GET /v1/me/event-access` (con la sesión de Comunica, `withSession`) y
// guarda la respuesta en el móvil para que el evento funcione SIN CONEXIÓN en
// el local (PLAN_EVENTOS_RESTRINGIDOS §2.5, archivado).
//
// Caché `@eventAccess/v1`: `{ [personId]: { [appEventId]: { linked, self, child, at } } }`
//
//   · Concedido (`self || family && child`): vale 21 días. Se usa al
//     instante y se vuelve a pedir en cada comprobación con conexión.
//   · No concedido: 10 minutos (quien se inscribe en el último momento).
//   · Si la red falla, un «concedido» de hasta 60 días vale (stale-if-error).
//   · Al acabar la sesión de Comunica (salir o revocada) se borra entera: el
//     acceso es de la ficha, no del móvil.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { isAnswerGranted, type EventAccessAnswer } from '@/utils/eventAccess';
import { logger } from '@/utils/logger';
import { getComunicaApi, isComunicaApiAvailable } from './index';
import { getSessionState, initSession, onSessionEnd } from './session';

export const EVENT_ACCESS_CACHE_KEY = '@eventAccess/v1';
const DAY = 24 * 60 * 60 * 1000;
export const GRANTED_TTL_MS = 21 * DAY;
export const DENIED_TTL_MS = 10 * 60 * 1000;
export const STALE_IF_ERROR_MS = 60 * DAY;
/** El servidor acepta de 1 a 10 eventos por llamada. */
export const MAX_EVENTS_PER_CALL = 10;

interface CacheEntry extends EventAccessAnswer {
  at: number;
}
type Cache = Record<string, Record<string, CacheEntry>>;

async function readCache(): Promise<Cache> {
  try {
    const raw = await AsyncStorage.getItem(EVENT_ACCESS_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Cache) : {};
  } catch {
    return {};
  }
}

async function writeCache(cache: Cache): Promise<void> {
  try {
    await AsyncStorage.setItem(EVENT_ACCESS_CACHE_KEY, JSON.stringify(cache));
  } catch (e) {
    logger.warn('[eventAccess] no se ha podido guardar la caché', e);
  }
}

/** Borra la caché entera (al salir de Comunica). */
export async function clearEventAccessCache(): Promise<void> {
  try {
    await AsyncStorage.removeItem(EVENT_ACCESS_CACHE_KEY);
  } catch {
    // Nada que hacer: la próxima lectura con otra persona no la usa igual.
  }
}

let cleanupRegistered = false;
function ensureCleanupOnSessionEnd() {
  if (cleanupRegistered) return;
  cleanupRegistered = true;
  onSessionEnd(() => {
    void clearEventAccessCache();
  });
}

const isEntry = (v: unknown): v is CacheEntry =>
  !!v &&
  typeof v === 'object' &&
  typeof (v as CacheEntry).at === 'number' &&
  typeof (v as CacheEntry).self === 'boolean' &&
  typeof (v as CacheEntry).child === 'boolean' &&
  typeof (v as CacheEntry).linked === 'boolean';

const answerOf = (e: CacheEntry): EventAccessAnswer => ({
  linked: e.linked,
  self: e.self,
  child: e.child,
});

/**
 * Lo que vale de la caché ahora (puro, para poder probarlo). `staleIfError`:
 * la red ha fallado, así que un «concedido» de hasta 60 días también vale.
 */
export function validCachedAnswer(
  entry: unknown,
  family: boolean,
  now: number,
  staleIfError = false,
): EventAccessAnswer | null {
  if (!isEntry(entry)) return null;
  const age = now - entry.at;
  if (age < 0) return null;
  const granted = isAnswerGranted(entry, family);
  if (granted) {
    const ttl = staleIfError ? STALE_IF_ERROR_MS : GRANTED_TTL_MS;
    return age <= ttl ? answerOf(entry) : null;
  }
  return !staleIfError && age <= DENIED_TTL_MS ? answerOf(entry) : null;
}

/** Las respuestas guardadas que valen ahora para esta persona. */
export async function readCachedEventAccess(
  personId: string,
  families: Record<string, boolean>,
  now = Date.now(),
): Promise<Record<string, EventAccessAnswer>> {
  const cache = await readCache();
  const mine = cache[personId] ?? {};
  const out: Record<string, EventAccessAnswer> = {};
  for (const [eventId, family] of Object.entries(families)) {
    const a = validCachedAnswer(mine[eventId], family, now);
    if (a) out[eventId] = a;
  }
  return out;
}

export type EventAccessFetch =
  /** Sin sesión (o sin servidor): no se ha preguntado. */
  | { kind: 'signedOut' }
  /** El servidor ha contestado (cada evento pedido tiene respuesta). */
  | { kind: 'ok'; answers: Record<string, EventAccessAnswer> }
  /**
   * No se ha podido (red, 503, `MW_OFF`). `answers` = solo los «concedido»
   * guardados de menos de 60 días (stale-if-error); el resto, «no se puede».
   */
  | { kind: 'error'; answers: Record<string, EventAccessAnswer> };

/**
 * Pregunta al servidor por estos eventos de la app (con la regla de `family`
 * de cada uno) y guarda lo que conteste. Nunca lanza.
 */
export async function fetchEventAccess(
  families: Record<string, boolean>,
  now: () => number = Date.now,
): Promise<EventAccessFetch> {
  const ids = Object.keys(families);
  if (ids.length === 0) return { kind: 'ok', answers: {} };
  if (!isComunicaApiAvailable()) return { kind: 'signedOut' };
  let personId: string | null = null;
  try {
    const api = getComunicaApi();
    ensureCleanupOnSessionEnd();
    await initSession();
    const session = getSessionState();
    if (session.status !== 'signedIn' || !session.me) {
      return { kind: 'signedOut' };
    }
    personId = session.me.personId;
    const answers: Record<string, EventAccessAnswer> = {};
    for (let i = 0; i < ids.length; i += MAX_EVENTS_PER_CALL) {
      const chunk = ids.slice(i, i + MAX_EVENTS_PER_CALL);
      const res = await api.getEventAccess(chunk);
      for (const id of chunk) {
        // Uno que el servidor no devuelva: como no enlazado (nadie entra).
        answers[id] = res.events[id] ?? {
          linked: false,
          self: false,
          child: false,
        };
      }
    }
    // Si mientras tanto ha cambiado la sesión, no se guarda nada de otra ficha.
    const after = getSessionState();
    if (after.status !== 'signedIn' || after.me?.personId !== personId) {
      return { kind: 'signedOut' };
    }
    const cache = await readCache();
    const at = now();
    // Solo la persona de ahora: la de otra ficha no tiene nada que hacer aquí.
    const mine: Record<string, CacheEntry> = { ...(cache[personId] ?? {}) };
    for (const [id, a] of Object.entries(answers)) mine[id] = { ...a, at };
    await writeCache({ [personId]: mine });
    return { kind: 'ok', answers };
  } catch (e) {
    logger.info('[eventAccess] no se ha podido comprobar el acceso', e);
    const answers: Record<string, EventAccessAnswer> = {};
    if (personId) {
      const mine = (await readCache())[personId] ?? {};
      for (const [id, family] of Object.entries(families)) {
        const a = validCachedAnswer(mine[id], family, now(), true);
        if (a) answers[id] = a;
      }
    }
    return { kind: 'error', answers };
  }
}
