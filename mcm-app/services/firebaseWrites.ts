/**
 * Costura común para las escrituras de UI a Firebase (feedback, bugs,
 * sugerencias, evaluaciones, encuestas, reflexiones…). Antes cada pantalla
 * repetía el ritual `getDatabase(getFirebaseApp())` → `ref` → `push`/`set` a
 * mano, sin ningún reintento — una evaluación enviada con wifi flojo se
 * perdía con un toast de error, mientras que `useFirebaseData` (lecturas)
 * llevaba tiempo con `withRetry`. Estas dos primitivas dan reintento con
 * backoff a las escrituras también, sin lógica de dominio: cada caller sigue
 * decidiendo su ruta y forma de payload.
 */
import * as Network from 'expo-network';
import { getDatabase, onValue, ref, push, set } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { withRetry } from '@/hooks/useFirebaseData';
import { isPermissionDenied } from '@/utils/firebaseErrors';
import { logger } from '@/utils/logger';

/**
 * Lanza si no hay red. RTDB NO falla sin conexión: guarda la escritura en
 * memoria y su promesa no se resuelve hasta que vuelve la red, así que la
 * pantalla se quedaba en «Enviando…» sin fin, y al cerrar la app se perdía.
 * Se mira ANTES de escribir para que un reintento a mano no salga dos veces.
 */
export async function assertOnline(): Promise<void> {
  let offline = false;
  try {
    const state = await Network.getNetworkStateAsync();
    offline = !state.isConnected || state.isInternetReachable === false;
  } catch {
    // Sin saberlo, se intenta.
  }
  // El texto lo reconoce `isOfflineError`: no va a Sentry como si fuera fallo.
  if (offline) throw new Error('Network request failed (sin conexión)');
}

/**
 * Avisa cuando hay conexión con Firebase: al apuntarse, si ya la hay, y cada
 * vez que se recupera. Devuelve cómo dejar de escuchar.
 */
export function onConnected(cb: () => void): () => void {
  const failed = (e: unknown) => logger.warn('firebase: conexión', e);
  try {
    return onValue(
      ref(getDatabase(getFirebaseApp()), '.info/connected'),
      (snap) => {
        if (snap.val() === true) cb();
      },
      failed,
    );
  } catch (e) {
    failed(e);
    return () => {};
  }
}

/** RTDB rechaza `undefined`; lo quitamos igual que ya hacían los servicios
 *  existentes (`cloudPlaylistService.ts`, `choirSessionService.ts`). No-op
 *  para valores escalares (string/number/boolean) — RTDB también acepta
 *  escribir un escalar directamente en una ruta, no solo objetos. */
function cleanPayload<T>(payload: T): T {
  return JSON.parse(JSON.stringify(payload));
}

/** Una key para `path`. Se hace en el móvil: no escribe ni necesita red. */
export function newPushKey(path: string): string {
  const { key } = push(ref(getDatabase(getFirebaseApp()), path));
  if (!key) throw new Error(`push() sin key en ${path}`);
  return key;
}

/**
 * `push` + `set` con retry SEGURO: la key se genera UNA sola vez (antes de
 * cualquier reintento) y solo se reintenta el `set` — eso sí es idempotente
 * (misma key, mismo valor). Regenerar la key en cada intento crearía
 * entradas duplicadas si un intento anterior en realidad sí había llegado.
 *
 * Devuelve la key generada. Sin conexión la deja en la memoria de RTDB hasta
 * que vuelva; con `sinPrisa: false` lanza al momento. `key`: la que ya se sacó
 * con `newPushKey`.
 */
export async function pushWithRetry(
  path: string,
  payload: unknown,
  { sinPrisa = true, key }: { sinPrisa?: boolean; key?: string } = {},
): Promise<string> {
  if (!sinPrisa) await assertOnline();
  const db = getDatabase(getFirebaseApp());
  const newKey = key ?? newPushKey(path);
  const newRef = ref(db, `${path}/${newKey}`);
  const clean = cleanPayload(payload);

  try {
    await withRetry(() => set(newRef, clean), { op: 'write', path });
  } catch (err) {
    // `withRetry` ya reportó la denegación de reglas con su path; aquí solo
    // registramos los fallos que NO son de permisos, para no duplicar evento.
    if (!isPermissionDenied(err)) {
      logger.error(`[firebaseWrites] pushWithRetry falló en ${path}:`, err);
    }
    throw err;
  }
  return newKey;
}

/** `set` con retry sobre una ruta concreta (sobrescribe lo que hubiera). Sin
 *  conexión lanza al momento (`assertOnline`). */
export async function setWithRetry(
  path: string,
  payload: unknown,
): Promise<void> {
  await assertOnline();
  const db = getDatabase(getFirebaseApp());
  const targetRef = ref(db, path);
  const clean = cleanPayload(payload);

  try {
    await withRetry(() => set(targetRef, clean), { op: 'write', path });
  } catch (err) {
    if (!isPermissionDenied(err)) {
      logger.error(`[firebaseWrites] setWithRetry falló en ${path}:`, err);
    }
    throw err;
  }
}
