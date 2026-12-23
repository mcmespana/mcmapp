// Entrar en Comunica con la cuenta de la app (decisión `identidad-app`): quien
// ya ha entrado en la MCM App con Google o Apple manda su pase de Firebase y el
// servidor lo cambia por una sesión (`POST /v1/auth/app-account`), con la misma
// regla que el código: las fichas de ese correo, o «¿Quién eres?».
//
// Desde el 14/11/2026 (el área nativa pasa a ser la de todos) la comprobación
// se hace SOLA al abrir el acceso y la persona solo pulsa «Entrar en Comunica».
// Nunca se entra sin pulsar, salvo cuando el servidor ha cerrado una sesión que
// ya estaba abierta y la persona no había salido a propósito.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFirebaseAuth } from '@/utils/firebaseAuth';
import { getComunicaApi } from './index';
import { isComunicaApiError } from './client';
import type { Me, PersonChoice, Tokens } from './contract';
import {
  APP_ACCOUNT_OPT_OUT_KEY as OPT_OUT_KEY,
  appAccountOptOutMarked,
  getSessionState,
  initSession,
  signIn,
} from './session';
import { isApplePrivateRelay } from '@/utils/eventAccess';
import { logger } from '@/utils/logger';

/** El pase de Firebase de quien ha entrado en la app, o `null`. Con `fresh`, uno recién pedido a Google. */
export async function currentAppIdToken(fresh = false): Promise<string | null> {
  try {
    const u = getFirebaseAuth().currentUser;
    return u ? await u.getIdToken(fresh) : null;
  } catch {
    return null;
  }
}

/** ¿Ha salido de Comunica a propósito? Entonces no se vuelve a entrar solo. */
export async function appAccountOptedOut(): Promise<boolean> {
  if (appAccountOptOutMarked()) return true;
  try {
    return (await AsyncStorage.getItem(OPT_OUT_KEY)) === '1';
  } catch {
    return true;
  }
}

/** Lo que dice el servidor de la cuenta de la app. */
export type AppAccountCheck =
  /** Lista para entrar: la sesión ya está creada, falta guardarla. */
  | { kind: 'ready'; tokens: Tokens; me: Me }
  /** El correo es de varias fichas: «¿Quién eres?». */
  | { kind: 'choose'; idToken: string; choices: PersonChoice[] }
  /** Ese correo no está en Comunica. */
  | { kind: 'no_match' }
  /** No hay cuenta de la app abierta (o Firebase no da el pase). */
  | { kind: 'no_account' }
  /** No se ha podido (sin red, el servidor, el pase): `error` dice qué. */
  | { kind: 'failed'; error: unknown };

/**
 * Comprueba la cuenta de la app contra el servidor. Si el pase no vale
 * (`bad_app_token`: caducado, o con una clave de Google que el servidor aún
 * no tenía), se pide uno nuevo a Firebase y se repite UNA vez.
 */
export async function checkAppAccount(): Promise<AppAccountCheck> {
  let idToken = await currentAppIdToken();
  if (!idToken) return { kind: 'no_account' };
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await getComunicaApi().appAccount({ idToken });
      if ('choose' in res) {
        return { kind: 'choose', idToken, choices: res.choose };
      }
      return { kind: 'ready', tokens: res, me: res.me };
    } catch (e) {
      if (isComunicaApiError(e) && e.reason === 'no_match') {
        return { kind: 'no_match' };
      }
      const badToken = isComunicaApiError(e) && e.reason === 'bad_app_token';
      if (badToken && attempt === 0) {
        const fresh = await currentAppIdToken(true);
        if (fresh) {
          idToken = fresh;
          continue;
        }
      }
      return { kind: 'failed', error: e };
    }
  }
}

/** ¿Es un fallo que se arregla solo con volver a probar (sin red, el servidor un momento)? */
export function isTransient(check: AppAccountCheck): boolean {
  if (check.kind !== 'failed') return false;
  const e = check.error;
  return !isComunicaApiError(e) || e.retryable;
}

// ── Entrada automática por un evento restringido (PLAN_EVENTOS_RESTRINGIDOS §2.4) ──
//
// Revisa la regla del 14/11 («nunca se entra sin pulsar») SOLO para este caso,
// a petición del usuario: si hay un evento restringido que se puede ver, no
// hay sesión de Comunica y la cuenta de la app tiene un correo de verdad, se
// entra sola con la cuenta de la app cuando ese correo es de UNA ficha.

export const AUTO_ENTER_LAST_TRY_KEY = 'eventAccess.autoEnter.lastTry';
const HOUR = 60 * 60 * 1000;
/** Como mucho un intento cada 6 h; tras un `no_match`, cada 24 h. */
export const AUTO_ENTER_EVERY_MS = 6 * HOUR;
export const AUTO_ENTER_AFTER_NO_MATCH_MS = 24 * HOUR;

export type AutoEnterResult =
  /** Ha entrado sola: la sesión ya está guardada. */
  | { kind: 'entered'; me: Me }
  /** El correo es de varias fichas: hay que elegir (en modo aviso). */
  | { kind: 'choose'; idToken: string; choices: PersonChoice[] }
  /** No se ha intentado: `why` dice qué condición faltaba. */
  | { kind: 'skipped'; why: string }
  /** Se ha intentado y no ha habido sesión (`no_match`, `failed`…). */
  | { kind: 'nothing'; check: AppAccountCheck['kind'] };

interface LastTry {
  at: number;
  noMatch?: boolean;
}

async function readLastTry(): Promise<LastTry | null> {
  try {
    const raw = await AsyncStorage.getItem(AUTO_ENTER_LAST_TRY_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as LastTry;
    return typeof v?.at === 'number' ? v : null;
  } catch {
    return null;
  }
}

/** ¿Toca intentarlo ya? Puro, para probarlo. */
export function autoEnterDue(last: LastTry | null, now: number): boolean {
  if (!last) return true;
  const wait = last.noMatch
    ? AUTO_ENTER_AFTER_NO_MATCH_MS
    : AUTO_ENTER_EVERY_MS;
  return now - last.at >= wait || now < last.at;
}

/**
 * Intenta entrar en Comunica con la cuenta de la app porque hay un evento
 * restringido. Solo si se cumple TODO:
 *
 *   1. hay al menos un evento restringido que se puede ver (`hasRestrictedEvent`);
 *   2. no hay sesión de Comunica;
 *   3. hay cuenta de la app y su correo NO es el oculto de Apple
 *      (`@privaterelay.appleid.com`: siempre da `no_match` y gasta cupo);
 *   4. la persona no ha salido de Comunica a propósito (`optOut`);
 *   5. no se ha intentado en las últimas 6 h (24 h tras un `no_match`).
 *
 * `ready` → `signIn` sin pulsar. `choose` → se devuelve para «¿Quién eres?».
 * Nunca lanza.
 */
export async function autoEnterForRestrictedEvent(opts: {
  hasRestrictedEvent: boolean;
  email: string | null | undefined;
  now?: number;
}): Promise<AutoEnterResult> {
  const now = opts.now ?? Date.now();
  if (!opts.hasRestrictedEvent) return { kind: 'skipped', why: 'no_event' };
  const email = opts.email?.trim().toLowerCase() ?? '';
  if (!email) return { kind: 'skipped', why: 'no_account' };
  if (isApplePrivateRelay(email))
    return { kind: 'skipped', why: 'hidden_email' };
  try {
    await initSession();
    if (getSessionState().status !== 'signedOut')
      return { kind: 'skipped', why: 'session' };
    if (await appAccountOptedOut()) return { kind: 'skipped', why: 'opt_out' };
    if (!autoEnterDue(await readLastTry(), now))
      return { kind: 'skipped', why: 'too_soon' };

    const check = await checkAppAccount();
    // Sin red o sin cuenta: no cuenta como intento (no ha gastado cupo útil).
    if (check.kind !== 'no_account' && !isTransient(check)) {
      const mark: LastTry = { at: now, noMatch: check.kind === 'no_match' };
      await AsyncStorage.setItem(
        AUTO_ENTER_LAST_TRY_KEY,
        JSON.stringify(mark),
      ).catch(() => {});
    }
    if (check.kind === 'ready') {
      // Mientras se preguntaba, ¿ha entrado o salido a mano? Entonces manda eso.
      if (
        getSessionState().status !== 'signedOut' ||
        (await appAccountOptedOut())
      )
        return { kind: 'skipped', why: 'session' };
      await signIn(check.tokens, check.me);
      return { kind: 'entered', me: check.me };
    }
    if (check.kind === 'choose') {
      return { kind: 'choose', idToken: check.idToken, choices: check.choices };
    }
    return { kind: 'nothing', check: check.kind };
  } catch (e) {
    logger.info('[comunica] entrada automática por evento', e);
    return { kind: 'nothing', check: 'failed' };
  }
}
