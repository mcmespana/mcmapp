import { logger } from '@/utils/logger';
import { useState, useEffect } from 'react';
import { getDatabase, ref, get, type DataSnapshot } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { gospelFromNode } from '@/utils/dailyPhrase';
import {
  DAILY_READINGS_PREFIX,
  pruneDailyReadingsCache,
} from '@/utils/dailyReadingsCache';

export interface DailyReadings {
  evangelio?: {
    texto: string;
    cita: string;
    comentario: string;
    comentarista: string;
    url: string;
  };
  lectura1?: {
    texto: string;
    cita: string;
  };
  lectura2?: {
    texto: string;
    cita: string;
  };
  salmo?: {
    texto: string;
    cita: string;
  };
  info?: {
    diaLiturgico: string;
    titulo: string;
  };
}

const CACHE_PREFIX = DAILY_READINGS_PREFIX;

// Poda la caché de lecturas UNA vez por proceso (no una vez por montaje del
// hook — hay varias pantallas de Contigo que lo usan a la vez). Antes nada
// la podaba nunca: cada día navegado sumaba una clave para siempre. Va sin
// `await` (fire-and-forget, con catch dentro de `pruneDailyReadingsCache`)
// para no retrasar el primer render de las lecturas del día.
let prunedThisSession = false;

// La portada de Contigo monta el hook dos veces (las lecturas y la frase del
// día): el que llega segundo se engancha a la petición que ya está en curso.
const inflight = new Map<string, Promise<DataSnapshot>>();

function fetchReadings(date: string): Promise<DataSnapshot> {
  const running = inflight.get(date);
  if (running) return running;
  const db = getDatabase(getFirebaseApp());
  const p = get(ref(db, `seccion_oracion/lecturas/${date}`)).finally(() => {
    inflight.delete(date);
  });
  inflight.set(date, p);
  return p;
}

export function useDailyReadings(dateStr: string) {
  // Las lecturas van con su fecha: al pasar de día, las del anterior no valen
  // ni un momento (se guardaban como favorito del día nuevo).
  const [loaded, setLoaded] = useState<{
    date: string;
    readings: DailyReadings | null;
  }>({ date: '', readings: null });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let isMounted = true;
    /** ¿Ya hay lecturas de este día en pantalla? */
    let shown = false;
    const setReadings = (readings: DailyReadings | null) => {
      shown = !!readings;
      setLoaded({ date: dateStr, readings });
    };

    if (!prunedThisSession) {
      prunedThisSession = true;
      pruneDailyReadingsCache().catch(() => {});
    }

    async function load() {
      if (!dateStr) return;

      // Datos de prueba en desarrollo, como `useFirebaseData`: las mismas
      // lecturas para cualquier día (o ninguna, en el modo `empty`).
      if (process.env.EXPO_PUBLIC_FIREBASE_FIXTURES) {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const fixtures = require('@/utils/devFirebaseFixtures');
        if (fixtures.devFixtureDelay('lecturas')) {
          await fixtures.devFixtureWait('lecturas');
        }
        const fx = fixtures.devFixtureFor('lecturas') as
          | DailyReadings
          | undefined;
        if (isMounted) {
          setReadings(fx ?? null);
          setIsLoading(false);
        }
        return;
      }

      try {
        setIsLoading(true);
        setError(null);

        // 1. Check local cache first
        const cacheKey = `${CACHE_PREFIX}${dateStr}`;
        let cached = await AsyncStorage.getItem(cacheKey);

        let foundInBookmarks = null;

        // Una copia ilegible es como no tenerla: se baja otra vez.
        if (cached) {
          try {
            JSON.parse(cached);
          } catch {
            cached = null;
          }
        }

        if (!cached) {
          // Fallback to bookmarks if not in regular cache
          try {
            const bStr = await AsyncStorage.getItem('@contigo_bookmarks');
            if (bStr) {
              const bookmarks = JSON.parse(bStr);
              const found = bookmarks.find((b: any) => b.date === dateStr);
              if (found && found.readings) {
                foundInBookmarks = found.readings;
                cached = JSON.stringify(foundInBookmarks);
              }
            }
          } catch {}
        }

        if (cached) {
          if (isMounted) {
            setReadings(foundInBookmarks || JSON.parse(cached));
            setIsLoading(false); // We can show cached data while we might re-fetch
          }
        }

        // 2. Fetch from Firebase
        const snapshot = await fetchReadings(dateStr);

        if (snapshot.exists()) {
          const data = snapshot.val();

          // Parse dynamic fields based on "activo" key
          const parsedReadings: DailyReadings = {};

          // Evangelio
          // activoTexto  → fuente del texto/cita (dominicos para futuros, vidaNueva hoy)
          // activoComentario → fuente del comentario (vaticanNews +1..+14, vidaNueva hoy)
          if (data.evangelio) {
            parsedReadings.evangelio =
              gospelFromNode(data.evangelio) ?? undefined;
          }

          // Lectura 1
          if (data.lectura1) {
            const active = data.lectura1.activo || 'vidaNueva';
            parsedReadings.lectura1 = {
              texto:
                data.lectura1[`${active}Lectura1Texto`] ||
                data.lectura1[`${active}Texto`] ||
                '',
              cita: data.lectura1[`${active}Cita`] || '',
            };
          }

          // Lectura 2
          if (data.lectura2) {
            const active = data.lectura2.activo || 'vidaNueva';
            parsedReadings.lectura2 = {
              texto:
                data.lectura2[`${active}Lectura2Texto`] ||
                data.lectura2[`${active}Texto`] ||
                '',
              cita: data.lectura2[`${active}Cita`] || '',
            };
          }

          // Salmo
          if (data.salmo) {
            const active = data.salmo.activo || 'vidaNueva';
            parsedReadings.salmo = {
              texto:
                data.salmo[`${active}SalmoTexto`] ||
                data.salmo[`${active}Texto`] ||
                '',
              cita: data.salmo[`${active}Cita`] || '',
            };
          }

          // Info
          if (data.info) {
            const active = data.info.activo || 'vidaNueva';
            parsedReadings.info = {
              diaLiturgico: data.info[`${active}DiaLiturgico`] || '',
              titulo: data.info[`${active}Titulo`] || '',
            };
          }

          if (isMounted) {
            setReadings(parsedReadings);
          }

          // Cache it
          await AsyncStorage.setItem(cacheKey, JSON.stringify(parsedReadings));
        } else if (!cached && isMounted) {
          // Only set empty if not cached
          setReadings(null);
        }
      } catch (err) {
        logger.error('Failed to load daily readings:', err);
        // Con las lecturas ya en pantalla (de la copia guardada, o porque lo
        // que ha fallado es guardarlas), el error las tapaba.
        if (isMounted && !shown)
          setError(err instanceof Error ? err : new Error('Unknown error'));
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    load();

    return () => {
      isMounted = false;
    };
  }, [dateStr]);

  const readings = loaded.date === dateStr ? loaded.readings : null;
  // Recién cambiado el día (el efecto aún no ha corrido) también es cargando:
  // si no, asomaba un instante «No se encontraron lecturas».
  const pending = loaded.date !== dateStr && !error;
  return { readings, isLoading: isLoading || pending, error };
}
