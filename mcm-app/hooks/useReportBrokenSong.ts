/**
 * Canciones con error de sintaxis (cola `songs/fallitos`): si una canción no se
 * puede parsear, se avisa a quien mantiene el cantoral dejando el fallo en
 * Firebase. Solo una vez por canción+línea, para no inundar la cola en cada
 * re-render.
 */
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { pushWithRetry } from '@/services/firebaseWrites';
import { logger } from '@/utils/logger';
import type { SongParseError } from '@/utils/songDocument';

export function useReportBrokenSong(
  error: SongParseError | null,
  song: {
    filename?: string;
    category?: string;
    title?: string;
    author?: string;
  },
): void {
  const { filename, category, title, author } = song;
  const reportedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!error || !filename) return;
    const reportKey = `${filename}::${error.line ?? '?'}::${error.column ?? '?'}`;
    if (reportedRef.current === reportKey) return;
    reportedRef.current = reportKey;
    pushWithRetry('songs/fallitos', {
      filename,
      category: category ?? null,
      title: title ?? null,
      author: author ?? null,
      message: error.message,
      line: error.line,
      column: error.column,
      lineText: error.lineText,
      reportedAt: new Date().toISOString(),
      timestamp: Date.now(),
      platform: Platform.OS,
      status: 'syntax-error',
    }).catch((err) =>
      logger.error('Error reportando canción con fallo a Firebase:', err),
    );
  }, [error, filename, category, title, author]);
}
