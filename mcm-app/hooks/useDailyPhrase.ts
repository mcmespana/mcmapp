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
  const { data } = useFirebaseData<unknown>(PHRASES_PATH, PHRASES_CACHE_KEY);
  return useMemo(() => (data ? normalizeCatalog(data) : null), [data]);
}

/**
 * La frase del día de `date`: un versículo del evangelio de ese día o una
 * frase de Santa María Rosa Molas (ver `utils/dailyPhrase.ts`). `null`
 * mientras no hay ni evangelio ni frases.
 */
export function useDailyPhrase(date: string): DailyPhrase | null {
  const { readings } = useDailyReadings(date);
  const catalog = usePhraseCatalog();
  const texto = readings?.evangelio?.texto;
  const cita = readings?.evangelio?.cita;
  return useMemo(
    () => choosePhrase(date, texto ? { texto, cita } : null, catalog),
    [date, texto, cita, catalog],
  );
}
