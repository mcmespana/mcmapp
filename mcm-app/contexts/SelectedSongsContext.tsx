import { logger } from '@/utils/logger';
import { trackEvent } from '@/utils/analytics';
import React, {
  createContext,
  useState,
  useContext,
  ReactNode,
  useMemo,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Representa una canción seleccionada por el usuario en su playlist actual.
 *
 *  - `transpose`: semitonos sobre el tono original (positivo sube, negativo
 *    baja). Se persiste por canción dentro de la selección. Si el usuario
 *    abre la canción desde fuera de la selección, este valor no aplica
 *    (la pantalla de detalle vuelve a un transpose efímero local).
 *  - `capoOverride`: cejilla alternativa para esta sesión/playlist. Si es
 *    null, se usa la cejilla original de la canción. Permite tocar "LA
 *    cejilla 3" aunque la canción diga "LA cejilla 2", sin cambiar los
 *    acordes (que siguen siendo LA). Independiente de `transpose`.
 *  - `order`: posición global asignada cuando el usuario reordena
 *    libremente. En modo "por categoría" se ignora.
 *  - `categoryHint`: clave de la categoría original (p. ej. "entrada").
 *    Se rellena cuando se conoce y se usa como agrupador por defecto y
 *    como pista para el agrupado tras una importación.
 */
export interface SelectedSong {
  filename: string;
  transpose: number;
  capoOverride?: number | null;
  order: number;
  categoryHint?: string;
  addedAt: number;
}

/** Forma persistida en AsyncStorage. */
interface StoredPlaylist {
  version: 2;
  songs: SelectedSong[];
}

const STORAGE_KEY = '@mcm_playlist_v2';
const LEGACY_STORAGE_KEY = '@mcm_selected_songs_v1';

interface SelectedSongsContextType {
  /** Lista de canciones seleccionadas, ya ordenada por `order` ascendente. */
  selectedSongs: SelectedSong[];
  /** Filenames en el mismo orden, para compatibilidad con código existente. */
  selectedFilenames: string[];
  /** Carga inicial desde AsyncStorage en curso. */
  isHydrated: boolean;

  isSongSelected: (filename: string) => boolean;
  getSelectedSong: (filename: string) => SelectedSong | undefined;

  addSong: (
    filename: string,
    opts?: {
      transpose?: number;
      capoOverride?: number | null;
      categoryHint?: string;
    },
  ) => void;
  removeSong: (filename: string) => void;
  clearSelection: () => void;
  setTranspose: (filename: string, transpose: number) => void;
  /** Sobreescribe la cejilla de una canción para esta playlist. null = usar la original. */
  setCapoOverride: (filename: string, capo: number | null) => void;

  /** Mueve la canción `filename` a la posición destino `toIndex` (0-based). */
  moveSong: (filename: string, toIndex: number) => void;
  /** Reemplaza completamente la playlist (importar, sincronización coro…). */
  replaceAll: (songs: SelectedSong[]) => void;
  /**
   * Pone al día canciones que han cambiado de fichero en el cantoral
   * (`utils/songRef.ts`). `current` devuelve el mismo objeto si no hay nada.
   */
  relocate: (current: (song: SelectedSong) => SelectedSong) => void;
}

const SelectedSongsContext = createContext<
  SelectedSongsContextType | undefined
>(undefined);

interface SelectedSongsProviderProps {
  children: ReactNode;
}

/**
 * Reordena `order` para que sean enteros consecutivos empezando en 0 y
 * **elimina duplicados** por `filename` (quedándose con la primera aparición).
 * Los duplicados se podían colar al importar/descargar playlists (un mismo
 * `filename` repetido) e inflaban el contador y rompían las keys de la lista.
 */
function normalizeOrder(songs: SelectedSong[]): SelectedSong[] {
  const seen = new Set<string>();
  return [...songs]
    .sort((a, b) => a.order - b.order || a.addedAt - b.addedAt)
    .filter((s) => {
      if (seen.has(s.filename)) return false;
      seen.add(s.filename);
      return true;
    })
    .map((s, i) => ({ ...s, order: i }));
}

export const SelectedSongsProvider: React.FC<SelectedSongsProviderProps> = ({
  children,
}) => {
  const [selectedSongs, setSelectedSongsState] = useState<SelectedSong[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const hydrationDone = useRef(false);
  // La lista entera se cambió o se vació antes de leer el disco: lo guardado
  // ya no cuenta.
  const replacedEarly = useRef(false);

  // Hidratar desde AsyncStorage en el primer render.
  useEffect(() => {
    let cancelled = false;
    // Lo que haya entrado antes de terminar de leer (abrir la app con un
    // `.mcm` o un QR) se suma a lo guardado, no se pierde. La copia nueva hace
    // que se guarde.
    const restore = (stored: SelectedSong[]) =>
      setSelectedSongsState((early) => {
        if (replacedEarly.current) return [...early];
        if (early.length === 0) return stored;
        return normalizeOrder([
          ...stored,
          ...early.map((s) => ({ ...s, order: s.order + stored.length })),
        ]);
      });
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as StoredPlaylist;
          if (parsed && parsed.version === 2 && Array.isArray(parsed.songs)) {
            if (!cancelled) {
              restore(normalizeOrder(parsed.songs));
            }
          }
        } else {
          // Migración tolerante desde el formato antiguo (array de strings).
          const legacy = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
          if (legacy) {
            try {
              const arr = JSON.parse(legacy);
              if (Array.isArray(arr)) {
                const now = Date.now();
                const migrated: SelectedSong[] = arr.map(
                  (filename: string, i: number) => ({
                    filename,
                    transpose: 0,
                    order: i,
                    addedAt: now + i,
                  }),
                );
                if (!cancelled) {
                  restore(migrated);
                }
              }
            } catch {
              // ignorar
            }
            await AsyncStorage.removeItem(LEGACY_STORAGE_KEY);
          } else if (!cancelled) {
            restore([]);
          }
        }
      } catch (e) {
        logger.error('Error hidratando playlist seleccionada', e);
      } finally {
        if (!cancelled) {
          hydrationDone.current = true;
          setIsHydrated(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persistencia tras cada cambio (ya hidratada).
  useEffect(() => {
    if (!hydrationDone.current) return;
    const stored: StoredPlaylist = { version: 2, songs: selectedSongs };
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stored)).catch((e) => {
      logger.error('Error guardando playlist seleccionada', e);
    });
  }, [selectedSongs]);

  const selectedSongsMap = useMemo(() => {
    const m = new Map<string, SelectedSong>();
    selectedSongs.forEach((s) => m.set(s.filename, s));
    return m;
  }, [selectedSongs]);

  const selectedFilenames = useMemo(
    () => selectedSongs.map((s) => s.filename),
    [selectedSongs],
  );

  const isSongSelected = useCallback(
    (filename: string) => selectedSongsMap.has(filename),
    [selectedSongsMap],
  );

  const getSelectedSong = useCallback(
    (filename: string) => selectedSongsMap.get(filename),
    [selectedSongsMap],
  );

  const addSong = useCallback<SelectedSongsContextType['addSong']>(
    (filename, opts) => {
      setSelectedSongsState((prev) => {
        if (prev.some((s) => s.filename === filename)) return prev;
        // "Creada" = la primera canción que entra en una selección vacía. Es el
        // único momento inequívoco: no hay un botón de "crear playlist".
        if (prev.length === 0) {
          trackEvent('playlist_usada', { accion: 'creada', tamano: '1-5' });
        }
        const next: SelectedSong = {
          filename,
          transpose: opts?.transpose ?? 0,
          ...(opts?.capoOverride != null
            ? { capoOverride: opts.capoOverride }
            : {}),
          order: prev.length,
          categoryHint: opts?.categoryHint,
          addedAt: Date.now(),
        };
        return [...prev, next];
      });
    },
    [],
  );

  const removeSong = useCallback((filename: string) => {
    setSelectedSongsState((prev) =>
      normalizeOrder(prev.filter((s) => s.filename !== filename)),
    );
  }, []);

  const clearSelection = useCallback(() => {
    if (!hydrationDone.current) replacedEarly.current = true;
    setSelectedSongsState([]);
  }, []);

  const setTranspose = useCallback((filename: string, transpose: number) => {
    // Normalizamos a (-11..+11). Octavas completas no aportan nada.
    let t = transpose;
    if (t >= 12 || t <= -12) t = t % 12;
    setSelectedSongsState((prev) =>
      prev.map((s) => (s.filename === filename ? { ...s, transpose: t } : s)),
    );
  }, []);

  const setCapoOverride = useCallback(
    (filename: string, capo: number | null) => {
      setSelectedSongsState((prev) =>
        prev.map((s) =>
          s.filename === filename ? { ...s, capoOverride: capo } : s,
        ),
      );
    },
    [],
  );

  const moveSong = useCallback((filename: string, toIndex: number) => {
    setSelectedSongsState((prev) => {
      const sorted = [...prev].sort((a, b) => a.order - b.order);
      const fromIndex = sorted.findIndex((s) => s.filename === filename);
      if (fromIndex < 0) return prev;
      const clamped = Math.max(0, Math.min(toIndex, sorted.length - 1));
      if (clamped === fromIndex) return prev;
      const [moved] = sorted.splice(fromIndex, 1);
      sorted.splice(clamped, 0, moved);
      return sorted.map((s, i) => ({ ...s, order: i }));
    });
  }, []);

  const replaceAll = useCallback((songs: SelectedSong[]) => {
    if (!hydrationDone.current) replacedEarly.current = true;
    setSelectedSongsState(normalizeOrder(songs));
  }, []);

  const relocate = useCallback<SelectedSongsContextType['relocate']>(
    (current) => {
      setSelectedSongsState((prev) => {
        const next = prev.map(current);
        return next.every((s, i) => s === prev[i])
          ? prev
          : normalizeOrder(next);
      });
    },
    [],
  );

  const contextValue = useMemo<SelectedSongsContextType>(
    () => ({
      selectedSongs,
      selectedFilenames,
      isHydrated,
      isSongSelected,
      getSelectedSong,
      addSong,
      removeSong,
      clearSelection,
      setTranspose,
      setCapoOverride,
      moveSong,
      replaceAll,
      relocate,
    }),
    [
      selectedSongs,
      selectedFilenames,
      isHydrated,
      isSongSelected,
      getSelectedSong,
      addSong,
      removeSong,
      clearSelection,
      setTranspose,
      setCapoOverride,
      moveSong,
      replaceAll,
      relocate,
    ],
  );

  return (
    <SelectedSongsContext.Provider value={contextValue}>
      {children}
    </SelectedSongsContext.Provider>
  );
};

export const useSelectedSongs = (): SelectedSongsContextType => {
  const context = useContext(SelectedSongsContext);
  if (context === undefined) {
    throw new Error(
      'useSelectedSongs must be used within a SelectedSongsProvider',
    );
  }
  return context;
};
