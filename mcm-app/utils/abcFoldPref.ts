/**
 * Qué partituras ABC salen abiertas en la hoja. De serie, NINGUNA: van
 * plegadas tras una barra «Partitura · Trompeta» (casi nadie toca la melodía
 * y ocupan media pantalla). La app recuerda TU instrumento sin preguntarlo:
 * si abres la partitura de flauta, la próxima canción trae abiertas las de
 * flauta (y las demás plegadas); si la pliegas, vuelve a salir plegada
 * (usuario, 20/12/2026). Sin ajuste aparte de «qué instrumento tocas»: la
 * preferencia es el último gesto con cada instrumento.
 *
 * La clave de un instrumento es la etiqueta del bloque
 * (`{start_of_abc: Flauta}`) en minúsculas; las partituras sin etiqueta
 * comparten la clave `''`. La saca `abcFoldKey` (`utils/songSheet.ts`) y
 * viaja tal cual en `data-k`.
 *
 * Vive en memoria (para pintar sin esperar) y en AsyncStorage (para la
 * próxima vez). Quien cambia es la hoja: al tocar la barra manda
 * `{ type: 'abc-fold', key, open }` y `SongDisplay` llama a
 * `setAbcScoreOpen`. Cambiarla NO recompone la hoja que se está viendo (ya
 * está como el usuario la dejó); la usa el siguiente HTML que se construya.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '@/utils/logger';

export const ABC_SCORES_OPEN_KEY = '@mcm_abc_scores_open_v1';

let cached: string[] | null = null;
let loading: Promise<readonly string[]> | null = null;

/** Claves abiertas en memoria (ninguna mientras no se ha leído). */
export function getOpenAbcScores(): readonly string[] {
  return cached ?? [];
}

/** ¿Ya se leyó de AsyncStorage (o se cambió en esta sesión)? */
export function isAbcScoresPrefLoaded(): boolean {
  return cached !== null;
}

function parse(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Lee la preferencia guardada (una sola vez por sesión). */
export function loadAbcScoresPref(): Promise<readonly string[]> {
  if (cached !== null) return Promise.resolve(cached);
  if (!loading) {
    loading = AsyncStorage.getItem(ABC_SCORES_OPEN_KEY)
      .then((raw) => {
        // Si se cambió mientras se leía, manda lo de ahora.
        if (cached === null) cached = parse(raw);
        return cached;
      })
      .catch((e) => {
        logger.warn('No se pudo leer qué partituras salen abiertas:', e);
        if (cached === null) cached = [];
        return cached;
      });
  }
  return loading;
}

/** Guarda el último gesto con un instrumento: abierta o plegada. */
export function setAbcScoreOpen(key: string, open: boolean): void {
  const now = cached ?? [];
  if (now.includes(key) === open) return;
  cached = open ? [...now, key] : now.filter((k) => k !== key);
  AsyncStorage.setItem(ABC_SCORES_OPEN_KEY, JSON.stringify(cached)).catch((e) =>
    logger.warn('No se pudo guardar qué partituras salen abiertas:', e),
  );
}

/** Solo tests: vuelve a «sin leer». */
export function __resetAbcScoresPrefForTests(): void {
  cached = null;
  loading = null;
}
