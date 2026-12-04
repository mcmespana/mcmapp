import { useMemo } from 'react';
import { useDailyReadings } from '@/hooks/useDailyReadings';
import { useFirebaseData } from '@/hooks/useFirebaseData';
import {
  choosePhrase,
  normalizeCatalog,
  type DailyPhrase,
  type PhraseCatalog,
} from '@/utils/dailyPhrase';

/** Nodo de Firebase con las frases de María Rosa Molas (`{ updatedAt, data }`). */
export const PHRASES_PATH = 'frases';
export const PHRASES_CACHE_KEY = 'frases_contigo';

/** El catálogo de frases, con la caché offline de siempre. */
export function usePhraseCatalog(): PhraseCatalog | null {
  return usePhraseCatalogState().catalog;
}

function usePhraseCatalogState(): {
  catalog: PhraseCatalog | null;
  loading: boolean;
} {
  const { data, loading } = useFirebaseData<unknown>(
    PHRASES_PATH,
    PHRASES_CACHE_KEY,
  );
  const catalog = useMemo(() => (data ? normalizeCatalog(data) : null), [data]);
  return { catalog, loading };
}

/**
 * La frase del día de `date`: un versículo del evangelio de ese día o una
 * frase de Santa María Rosa Molas (ver `utils/dailyPhrase.ts`). `null`
 * mientras no hay ni evangelio ni frases.
 */
export function useDailyPhrase(date: string): DailyPhrase | null {
  return useDailyPhraseState(date).phrase;
}

/**
 * Lo mismo, y además si ya se sabe cuál es (`settled`: han respondido las
 * lecturas y el catálogo, aunque sea con nada). La portada de Contigo lo
 * espera antes de pintar: la frase llegaba un instante tarde y empujaba
 * 210 px todo lo de debajo (pasada Emil, `fix-layout-shift`).
 */
export function useDailyPhraseState(date: string): {
  phrase: DailyPhrase | null;
  settled: boolean;
} {
  const { readings, isLoading } = useDailyReadings(date);
  const { catalog, loading: catalogLoading } = usePhraseCatalogState();
  const texto = readings?.evangelio?.texto;
  const cita = readings?.evangelio?.cita;
  const phrase = useMemo(
    () => choosePhrase(date, texto ? { texto, cita } : null, catalog),
    [date, texto, cita, catalog],
  );
  return { phrase, settled: !isLoading && !catalogLoading };
}
