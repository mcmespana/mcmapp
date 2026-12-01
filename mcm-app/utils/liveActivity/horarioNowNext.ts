/**
 * El horario de un evento en la pantalla de bloqueo: qué toca AHORA, qué
 * viene DESPUÉS y lo siguiente. Lógica pura (`__tests__/horarioNowNext.test.ts`).
 *
 * Una Live Activity no se actualiza sola con la app cerrada (no hay servidor
 * que la empuje), así que lo que se le pasa tiene que no mentir aunque se
 * quede viejo:
 *   - las horas van en ABSOLUTO («17:00 Eucaristía»), nunca «en 20 min»
 *     calculado por la app (la cuenta atrás la lleva el propio iOS);
 *   - `staleAt` es la hora de lo siguiente: pasada esa hora sin abrir la app,
 *     el sistema la marca como caducada y el layout deja de decir «ahora» y
 *     enseña solo la lista con horas;
 *   - al abrir la app (o volver a ella) se recalcula todo.
 *
 * El formato es el del panel: `[{ fecha: 'YYYY-MM-DD', titulo, eventos: [{
 * hora: 'HH:MM', nombre, lugar?, icono? }] }]`. Las horas que no se entienden
 * (`"??"`, `"Tarde"`) no cuentan para saber qué toca, pero no se pierden.
 */

export interface HorarioDayRaw {
  fecha?: unknown;
  titulo?: unknown;
  eventos?: unknown;
}

export interface HorarioItem {
  /** Instante (ms, hora local del móvil). */
  at: number;
  /** «17:00», tal cual viene. */
  hora: string;
  nombre: string;
  lugar?: string;
  /** Fecha `YYYY-MM-DD`. */
  fecha: string;
}

export interface HorarioWindow {
  /** Lo que está pasando (lo último que ya empezó HOY), si hay. */
  now: HorarioItem | null;
  /** Lo siguiente (puede ser de mañana). */
  next: HorarioItem | null;
  /** Lo que viene después de `next` (para la lista caducada). */
  later: HorarioItem[];
  /** El evento ya ha terminado (no queda nada por delante). */
  over: boolean;
}

/** Cuántos de «después» se mandan (el payload de una Live Activity es corto). */
export const LATER_MAX = 3;
/** Longitud máxima de un nombre o lugar en la pantalla de bloqueo. */
export const TEXT_MAX = 48;
/**
 * Cuánto dura «ahora» como mucho si es lo último del día (no hay hora de
 * fin): pasado esto, lo último del día ya no se enseña como «ahora».
 */
export const LAST_NOW_MS = 2 * 3600_000;

const TIME_RE = /^(\d{1,2})[:.](\d{2})/;

const clip = (s: string) =>
  s.length > TEXT_MAX ? `${s.slice(0, TEXT_MAX - 1).trimEnd()}…` : s;

/** `YYYY-MM-DD` + `HH:MM` → ms en hora local, o `null`. */
export function itemTime(fecha: string, hora: string): number | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  const t = TIME_RE.exec(hora.trim());
  if (!d || !t) return null;
  const h = Number(t[1]);
  const m = Number(t[2]);
  if (h > 23 || m > 59) return null;
  return new Date(
    Number(d[1]),
    Number(d[2]) - 1,
    Number(d[3]),
    h,
    m,
    0,
    0,
  ).getTime();
}

/** Todos los actos con hora entendible, en orden. */
export function flattenHorario(days: unknown): HorarioItem[] {
  if (!Array.isArray(days)) return [];
  const out: HorarioItem[] = [];
  for (const raw of days as HorarioDayRaw[]) {
    if (!raw || typeof raw.fecha !== 'string' || !Array.isArray(raw.eventos)) {
      continue;
    }
    for (const ev of raw.eventos as Record<string, unknown>[]) {
      if (!ev || typeof ev.nombre !== 'string' || typeof ev.hora !== 'string') {
        continue;
      }
      const at = itemTime(raw.fecha, ev.hora);
      if (at === null) continue;
      out.push({
        at,
        hora: ev.hora.trim().slice(0, 5),
        nombre: clip(ev.nombre.trim()),
        lugar:
          typeof ev.lugar === 'string' && ev.lugar.trim()
            ? clip(ev.lugar.trim())
            : undefined,
        fecha: raw.fecha,
      });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** ¿Hay horario HOY o más adelante? (para enseñar el botón). */
export function horarioIsLive(days: unknown, now: number): boolean {
  return !horarioWindow(days, now).over;
}

export function horarioWindow(days: unknown, now: number): HorarioWindow {
  const items = flattenHorario(days);
  const nextIdx = items.findIndex((i) => i.at > now);
  const next = nextIdx >= 0 ? items[nextIdx] : null;
  const prev =
    nextIdx > 0 ? items[nextIdx - 1] : nextIdx < 0 ? items.at(-1) : null;
  // «Ahora» solo si es de hoy y, si es lo último del día, no hace horas.
  let nowItem: HorarioItem | null = null;
  if (prev) {
    const sameDayAsNext = next && next.fecha === prev.fecha;
    const fresh = now - prev.at < LAST_NOW_MS;
    if (sameDayAsNext || fresh) nowItem = prev;
  }
  return {
    now: nowItem,
    next,
    later:
      nextIdx >= 0 ? items.slice(nextIdx + 1, nextIdx + 1 + LATER_MAX) : [],
    over: next === null && nowItem === null,
  };
}

/** «hoy», «mañana» o «el 3/8», para lo siguiente si no es hoy. */
export function dayHint(item: HorarioItem, now: number): string {
  const today = new Date(now);
  const day = new Date(item.at);
  const startOf = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((startOf(day) - startOf(today)) / 86_400_000);
  if (diff <= 0) return 'hoy';
  if (diff === 1) return 'mañana';
  return `el ${day.getDate()}/${day.getMonth() + 1}`;
}

// ── Lo que se manda a la pantalla de bloqueo ────────────────────────────────

export interface HorarioLiveInput {
  event: string;
  bg: string;
  ink: string;
  accentOnDark: string;
}

/**
 * Las `props` de la Live Activity, la hora a la que caduca y el texto de la
 * notificación de Android, para un momento dado. `null` si ya no queda nada
 * (hay que quitarla).
 */
export function horarioLiveUpdate(
  input: HorarioLiveInput,
  days: unknown,
  now: number,
): {
  props: {
    event: string;
    bg: string;
    ink: string;
    accentOnDark: string;
    nowName: string;
    nowPlace: string;
    nextAt: number;
    nextHora: string;
    nextName: string;
    nextPlace: string;
    nextDay: string;
    later: string[];
    updatedAt: number;
  };
  staleAt?: number;
  android: { title: string; body: string };
} | null {
  const w = horarioWindow(days, now);
  if (w.over) return null;
  const next = w.next;
  const day = next ? dayHint(next, now) : '';
  const props = {
    ...input,
    nowName: w.now?.nombre ?? '',
    nowPlace: w.now?.lugar ?? '',
    nextAt: next?.at ?? now,
    nextHora: next?.hora ?? '',
    nextName: next?.nombre ?? 'Fin del horario',
    nextPlace: next?.lugar ?? '',
    nextDay: day,
    later: w.later.map((i) => `${i.hora} ${i.nombre}`),
    updatedAt: now,
  };
  const nextText = next
    ? `${next.hora} ${next.nombre}${day === 'hoy' ? '' : ` (${day})`}`
    : 'Fin del horario';
  return {
    props,
    // Pasada la hora de lo siguiente, «ahora» ya no es verdad: que caduque.
    staleAt: next?.at,
    android: {
      title: w.now ? `${input.event} · Ahora: ${w.now.nombre}` : input.event,
      body: `Después: ${nextText}`,
    },
  };
}
