// Los próximos eventos de Inicio, agrupados por cercanía. Puro.
import type { CalendarEvent } from '@/hooks/useCalendarEvents';

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function getWeekLabel(date: Date, today: Date): string | null {
  const diffTime = date.getTime() - today.getTime();
  // `round`: el día del cambio de hora de marzo dura 23 h, y con `floor` lo de
  // mañana salía como «Hoy».
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return 'Ya pasó';
  if (diffDays === 0) return 'Hoy';
  if (diffDays === 1) return 'Mañana';
  if (diffDays < 7) return 'Esta semana';
  if (diffDays < 14) return 'Próxima semana';
  if (diffDays < 28) return 'Este mes';

  // Beyond 28 days → don't show
  return null;
}

export interface EventGroup {
  label: string;
  events: CalendarEvent[];
}

export function getUpcomingEventsByWeek(
  eventsByDate: Record<string, CalendarEvent[]>,
  maxEvents: number,
  visibleCalendars: boolean[],
  /** Hoy, `YYYY-MM-DD` en hora local (`useToday`). */
  todayStr: string,
): EventGroup[] {
  const today = parseLocalDate(todayStr); // medianoche local, para getWeekLabel
  const seen = new Set<string>();
  const eventsByWeek: Map<string, CalendarEvent[]> = new Map();

  // ⚡ Bolt Optimization: Replaced chained .entries().filter().sort().forEach() with native for-of loops.
  // This allows early exits (break) when we reach maxEvents, avoiding processing
  // the entire calendar dataset unnecessarily when we only need the first few upcoming events.
  const sortedDates = Object.keys(eventsByDate)
    .filter((date) => date >= todayStr)
    .sort();

  for (const dateStr of sortedDates) {
    if (seen.size >= maxEvents) break;

    const evts = eventsByDate[dateStr];
    for (const evt of evts) {
      if (seen.size >= maxEvents) break;
      if (visibleCalendars[evt.calendarIndex] === false) continue;

      const key = `${evt.title}|${evt.startDate}`;
      if (!seen.has(key)) {
        const eventDate = parseLocalDate(dateStr);
        const label = getWeekLabel(eventDate, today);
        if (label === null) continue; // beyond 4 weeks — skip

        seen.add(key);

        if (!eventsByWeek.has(label)) {
          eventsByWeek.set(label, []);
        }
        eventsByWeek.get(label)!.push(evt);
      }
    }
  }

  // Preserve order: Hoy → Mañana → Esta semana → Próxima semana → Este mes
  const order = ['Hoy', 'Mañana', 'Esta semana', 'Próxima semana', 'Este mes'];
  const groups: EventGroup[] = [];

  order.forEach((label) => {
    if (eventsByWeek.has(label)) {
      groups.push({ label, events: eventsByWeek.get(label)! });
      eventsByWeek.delete(label);
    }
  });

  // Add remaining weeks in order
  eventsByWeek.forEach((events, label) => {
    groups.push({ label, events });
  });

  return groups;
}
