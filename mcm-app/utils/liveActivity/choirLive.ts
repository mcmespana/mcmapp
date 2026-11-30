/**
 * El coro en vivo en la pantalla de bloqueo: qué canción va ahora, cuál
 * viene después y en qué punto de la lista estamos. Lógica pura
 * (`__tests__/choirLive.test.ts`).
 *
 * Lo pinta `widgets/CoroEnVivoActivity.tsx` (iOS) y la notificación fija de
 * Android; lo alimenta `components/LiveSurfacesBackground.tsx`, que sigue la
 * sesión del coro (`ChoirSessionContext`) y actualiza cada vez que el líder
 * cambia de canción.
 */
import type {
  ChoirCurrentSong,
  ChoirSession,
} from '@/services/choirSessionService';

export interface ChoirLiveProps {
  /** «Coro de San José» o «Coro en vivo». */
  choir: string;
  /** La canción que suena (o «Esperando al líder»). */
  title: string;
  /** Autor, si se sabe. */
  author: string;
  /** Tono y cejilla: «Tono Re · Cejilla 2», o vacío. */
  keyLine: string;
  /** Posición 1-based en la lista (0 = no está en la lista). */
  position: number;
  total: number;
  /** La siguiente de la lista, o vacío si es la última. */
  nextTitle: string;
  /** ¿Dirige este móvil? */
  leading: boolean;
  /** ¿Hay canción puesta? */
  hasSong: boolean;
}

/** «el-senor-es-mi-pastor.cho» → «El señor es mi pastor» (a falta de título). */
export function titleFromFilename(filename: string): string {
  const base = filename
    .replace(/^.*\//, '')
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/^\d+[\s_.-]*/, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  return base ? base[0].toLocaleUpperCase('es') + base.slice(1) : filename;
}

export function choirLiveProps(
  session: ChoirSession | null,
  leading: boolean,
  titleOf: (filename: string) => string | null,
  keyOf: (current: ChoirCurrentSong) => string,
): ChoirLiveProps | null {
  if (!session) return null;
  const list = [...(session.playlist ?? [])].sort((a, b) => a.order - b.order);
  const current = session.current;
  const idx = current
    ? list.findIndex((s) => s.filename === current.filename)
    : -1;
  const next = idx >= 0 ? list[idx + 1] : current ? undefined : list[0];
  const nameOf = (f: string) => titleOf(f) ?? titleFromFilename(f);
  return {
    choir: (session.choirName || 'Coro en vivo').slice(0, 40),
    title: current
      ? (current.title || nameOf(current.filename)).slice(0, 60)
      : leading
        ? 'Elige la primera canción'
        : 'Esperando al líder',
    author: (current?.author ?? '').slice(0, 40),
    keyLine: current ? keyOf(current) : '',
    position: idx >= 0 ? idx + 1 : 0,
    total: list.length,
    nextTitle: next ? nameOf(next.filename).slice(0, 60) : '',
    leading,
    hasSong: !!current,
  };
}

/** ¿Ha cambiado algo que se vea? (para no actualizar la Live Activity por nada). */
export function sameChoirLive(
  a: ChoirLiveProps | null,
  b: ChoirLiveProps | null,
): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** El texto de la notificación fija de Android. */
export function choirLiveText(p: ChoirLiveProps): {
  title: string;
  body: string;
} {
  const pos = p.position ? `${p.position}/${p.total} · ` : '';
  return {
    title: `${p.choir} · ${pos}${p.title}`,
    body: [
      p.keyLine,
      p.nextTitle
        ? `Después: ${p.nextTitle}`
        : p.hasSong
          ? 'Última de la lista'
          : '',
    ]
      .filter(Boolean)
      .join(' · '),
  };
}
