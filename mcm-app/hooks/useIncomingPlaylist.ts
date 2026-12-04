import { logger } from '@/utils/logger';
import { useEffect, useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { File } from 'expo-file-system';

type ImportCallback = (songs: string[]) => void;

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
      let filenames: string[] | null = null;
      const v2 = parsed as { version?: unknown; songs?: unknown } | null;
      if (Array.isArray(parsed) && parsed.length > 0) {
        filenames = parsed.filter((f): f is string => typeof f === 'string');
      } else if (
        v2 &&
        v2.version === 2 &&
        Array.isArray(v2.songs) &&
        v2.songs.length > 0
      ) {
        filenames = (v2.songs as { filename: string }[])
          .map((s) => s.filename)
          .filter(Boolean);
      }
      if (filenames && filenames.length > 0) {
        onImportRef.current(filenames);
      }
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
