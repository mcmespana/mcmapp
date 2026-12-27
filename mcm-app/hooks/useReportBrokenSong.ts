/**
 * Canciones con error de sintaxis (cola `songs/fallitos`): si una canción no se
 * puede parsear, se avisa a quien mantiene el cantoral en el Buzón del editor.
 * Una vez por canción+línea mientras la app esté abierta, para no inundarlo
 * cada vez que se abre.
 */
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { sendSongReport } from '@/services/songReports';
import { logger } from '@/utils/logger';
import type { SongParseError } from '@/utils/songDocument';

const reported = new Set<string>();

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
  useEffect(() => {
    if (!error || !filename) return;
    const reportKey = `${filename}::${error.line ?? '?'}::${error.column ?? '?'}`;
    if (reported.has(reportKey)) return;
    reported.add(reportKey);
    sendSongReport(
      'fallitos',
      {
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
      },
      { sinPrisa: true },
    ).catch((err) => logger.error('Error reportando canción con fallo:', err));
  }, [error, filename, category, title, author]);
}
