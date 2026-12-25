// services/dailyPhraseNotices.ts
//
// Las frases del día de los próximos días, para el aviso de la mañana de
// Contigo (recordatorio del evangelio con «la frase del día»). Los avisos se
// programan con hasta 7 días de antelación, así que hay que saber ya la frase
// de cada uno de esos días.
//
// - Evangelio de cada día: primero la caché de lecturas (`@daily_readings_…`,
//   la que llena `useDailyReadings`); si no está, Firebase
//   (`seccion_oracion/lecturas/<fecha>/evangelio`, el scraper tiene dos
//   semanas por delante).
// - Frases de María Rosa Molas: la caché de `useFirebaseData` del nodo
//   `/frases`; si no está, Firebase.
// - Lo ya calculado se guarda por fecha (`@contigo_phrase_by_date`) para no
//   volver a pedir nada en cada resincronización.
//
// Nunca rechaza y tiene un tope de tiempo: sin red, los avisos salen con el
// texto de siempre.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { get, getDatabase, ref } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { DAILY_READINGS_PREFIX } from '@/utils/dailyReadingsCache';
import {
  choosePhrase,
  gospelFromNode,
  normalizeCatalog,
  type PhraseCatalog,
} from '@/utils/dailyPhrase';
import type { ReminderPhrase } from '@/utils/contigoReminders';
import { logger } from '@/utils/logger';

const PHRASES_PATH = 'frases';
/** La misma clave de caché que `usePhraseCatalog` (`hooks/useDailyPhrase.ts`). */
const PHRASES_CACHE_KEY = 'frases_contigo';
const BY_DATE_KEY = '@contigo_phrase_by_date';
/** Tope para todo el cálculo: no puede frenar la programación de avisos. */
const BUDGET_MS = 6000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    p,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

async function readJSON(key: string): Promise<unknown> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function loadCatalog(): Promise<PhraseCatalog | null> {
  const cached = await readJSON(`${PHRASES_CACHE_KEY}_data`);
  if (cached) return normalizeCatalog(cached);
  try {
    const snap = await get(
      ref(getDatabase(getFirebaseApp()), `${PHRASES_PATH}/data`),
    );
    return snap.exists() ? normalizeCatalog(snap.val()) : null;
  } catch {
    return null;
  }
}

async function loadGospel(
  date: string,
): Promise<{ texto: string; cita: string } | null> {
  const cached = (await readJSON(`${DAILY_READINGS_PREFIX}${date}`)) as {
    evangelio?: { texto?: string; cita?: string };
  } | null;
  if (cached?.evangelio?.texto) {
    return { texto: cached.evangelio.texto, cita: cached.evangelio.cita ?? '' };
  }
  try {
    const snap = await get(
      ref(
        getDatabase(getFirebaseApp()),
        `seccion_oracion/lecturas/${date}/evangelio`,
      ),
    );
    const g = snap.exists() ? gospelFromNode(snap.val()) : null;
    return g?.texto ? { texto: g.texto, cita: g.cita } : null;
  } catch {
    return null;
  }
}

/** Va dejando cada frase en `out` según sale: si el tiempo se acaba, vale lo que haya. */
async function compute(
  dates: string[],
  out: Record<string, ReminderPhrase>,
): Promise<void> {
  const stored =
    ((await readJSON(BY_DATE_KEY)) as Record<string, ReminderPhrase> | null) ??
    {};
  const missing = dates.filter((d) => !stored[d]?.text);
  for (const d of dates) if (stored[d]?.text) out[d] = stored[d];

  if (missing.length > 0) {
    const catalog = await loadCatalog();
    // A la vez: sin red, un día que no contesta no deja a los demás sin frase.
    await Promise.all(
      missing.map(async (d) => {
        const p = choosePhrase(d, await loadGospel(d), catalog);
        if (p) out[d] = { text: p.text, source: p.source };
      }),
    );
  }

  // Se guarda solo la ventana actual: lo pasado se cae solo.
  AsyncStorage.setItem(BY_DATE_KEY, JSON.stringify(out)).catch(() => {});
}

/** Frase de cada fecha que se haya podido sacar. Nunca rechaza. */
export async function loadReminderPhrases(
  dates: string[],
): Promise<Record<string, ReminderPhrase>> {
  const out: Record<string, ReminderPhrase> = {};
  try {
    await withTimeout(compute(dates, out), BUDGET_MS);
  } catch (e) {
    logger.warn('[contigo] sin frases para los avisos', e);
  }
  return { ...out };
}

/**
 * Olvida las frases ya calculadas (p. ej. al cambiar el catálogo, para que
 * los avisos recojan las nuevas).
 */
export async function clearReminderPhrases(): Promise<void> {
  await AsyncStorage.removeItem(BY_DATE_KEY).catch(() => {});
}
