/**
 * El **enlace** entre la playlist que tienes en el móvil y su copia en la nube.
 *
 * Es lo que permite responder a la pregunta que antes no tenía respuesta:
 * «he tocado 3 canciones, ¿esto que veo es lo que está subido o no?». Con el
 * enlace guardado (código + coro + firma de la lista en el momento de
 * subir/importar) la pantalla puede decir «guardada» o «cambios sin guardar»,
 * y ofrecer **actualizar** en vez de obligar a inventarse otro código.
 *
 * Se persiste en AsyncStorage: sobrevive a cerrar la app, que es justo cuando
 * antes se perdía el hilo (subo desde el ordenador, importo en el móvil, y al
 * día siguiente ya no hay forma de sobrescribir "la mía").
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '@/utils/logger';
import { isValidCode } from '@/utils/playlistCodes';

const STORAGE_KEY = '@mcm_playlist_link_v1';
/** Clave antigua: solo guardaba el código de la última subida. */
const LEGACY_CODE_KEY = '@mcm_last_upload_code';

export interface PlaylistLink {
  /** Código de 4 dígitos bajo el que vive en `/playlistShares`. */
  code: string;
  /** Nombre con el que se subió («Eucaristía 7 ago»). */
  name?: string;
  choirId?: string;
  choirName?: string;
  /**
   * Firma (`playlistSignature`) de la selección en el momento de subirla o
   * importarla. Si la firma actual difiere, hay cambios sin guardar.
   */
  signature: string;
  /** Cuándo se sincronizó por última vez. */
  syncedAt: number;
  /** ¿La subimos desde este dispositivo? Entonces actualizarla no pide contraseña. */
  owned: boolean;
}

/**
 * «Tu selección» y «Cantos para el domingo» montan cada una la suya (una
 * debajo de la otra): lo que cambia una lo saben todas, como en `useMyChoir`.
 * Si no, «Tu selección» seguía enlazada a la playlist anterior y ofrecía
 * actualizarla con los cantos del domingo.
 */
const listeners = new Set<(link: PlaylistLink | null) => void>();

export function usePlaylistLink() {
  const [link, setLinkState] = useState<PlaylistLink | null>(null);
  const [isHydrated, setHydrated] = useState(false);
  // Lo que se lea del disco después de un cambio es más viejo que ese cambio.
  const touchedRef = useRef(false);

  useEffect(() => {
    const onChange = (next: PlaylistLink | null) => {
      touchedRef.current = true;
      setLinkState(next);
    };
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (touchedRef.current) return;
        if (raw) {
          const parsed = JSON.parse(raw) as PlaylistLink;
          if (parsed?.code && isValidCode(parsed.code) && !cancelled) {
            setLinkState(parsed);
          }
        } else {
          // Migración desde la versión que solo recordaba el código: se asume
          // que era nuestra (es lo que había subido este dispositivo) y que la
          // lista puede haber cambiado desde entonces (firma vacía).
          const legacy = await AsyncStorage.getItem(LEGACY_CODE_KEY);
          if (
            legacy &&
            isValidCode(legacy) &&
            !cancelled &&
            !touchedRef.current
          ) {
            setLinkState({
              code: legacy,
              signature: '',
              syncedAt: 0,
              owned: true,
            });
          }
          if (legacy) await AsyncStorage.removeItem(LEGACY_CODE_KEY);
        }
      } catch (e) {
        logger.error('playlist link restore error', e);
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setLink = useCallback((next: PlaylistLink | null) => {
    listeners.forEach((l) => l(next));
    if (next) {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
    } else {
      AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
    }
  }, []);

  return { link, setLink, isHydrated };
}
