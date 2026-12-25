import { logger } from '@/utils/logger';
import { useEffect, useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { File } from 'expo-file-system';

/** Una canción del archivo, con el tono y la cejilla que llevara. */
export interface IncomingSong {
  filename: string;
  transpose?: number;
  capoOverride?: number | null;
}

type ImportCallback = (songs: IncomingSong[]) => void;

/**
 * Hook that listens for incoming .mcm file URLs (when the app is opened
 * via a file from WhatsApp, Files, etc.) and calls onImport with the
 * parsed playlist data.
 */
export function useIncomingPlaylist(onImport: ImportCallback) {
  const onImportRef = useRef(onImport);
  onImportRef.current = onImport;

  const handleUrl = useCallback(async (url: string) => {
    if (!url) return;

    try {
      // On iOS/Android, when opened via a file, the URL will be a
      // file:// or content:// URI pointing to the .mcm file
      const isFileUrl =
        url.startsWith('file://') || url.startsWith('content://');
      if (!isFileUrl) return;

      if (Platform.OS === 'web') return;

      // La API nueva lee también los `content://` de Android (WhatsApp,
      // Archivos…); la antigua (`legacy`) los rechazaba («Unsupported scheme»,
      // Sentry MCMAPP-V), así que abrir un .mcm desde WhatsApp no funcionaba.
      let parsed: unknown;
      try {
        parsed = JSON.parse(await new File(url).text());
      } catch (err) {
        // Android nos ofrece para abrir casi cualquier archivo (fotos,
        // contactos…): si no se lee o no es JSON, no era una lista nuestra.
        logger.debug('[playlist] el archivo no es una lista .mcm:', err);
        return;
      }
      const v2 = parsed as { version?: unknown; songs?: unknown } | null;
      let songs: IncomingSong[] = [];
      if (Array.isArray(parsed)) {
        songs = parsed
          .filter((f): f is string => typeof f === 'string')
          .map((filename) => ({ filename }));
      } else if (v2 && v2.version === 2 && Array.isArray(v2.songs)) {
        songs = (v2.songs as (IncomingSong & { order?: number })[])
          .filter((s) => typeof s?.filename === 'string' && s.filename)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
          .map(({ filename, transpose, capoOverride }) => ({
            filename,
            ...(transpose ? { transpose } : {}),
            ...(capoOverride != null ? { capoOverride } : {}),
          }));
      }
      if (songs.length > 0) onImportRef.current(songs);
    } catch (err) {
      logger.error('Error handling incoming playlist file:', err);
    }
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    // Handle URL that launched the app (cold start)
    Linking.getInitialURL().then((url) => {
      if (url) handleUrl(url);
    });

    // Handle URL while app is already running (warm start)
    const subscription = Linking.addEventListener('url', (event) => {
      handleUrl(event.url);
    });

    return () => {
      subscription.remove();
    };
  }, [handleUrl]);
}
