// utils/calendarDayMarks.ts
//
// Las rayas de evento que se pintan bajo un día en la vista de mes. Con 11
// eventos se apilaban 11 y la semana entera crecía (pasada Emil, tanda 3):
// ahora hay tope, y primero van las de varios días, para que una convivencia
// no aparezca cortada a la mitad. La lista de debajo sigue diciendo cuántos hay.

/** Rayas de evento como mucho por día en la vista de mes. */
export const MAX_DAY_MARKS = 3;

export interface DayMark {
  startingDay: boolean;
  endingDay: boolean;
  color: string;
}

export function capDayMarks<T extends DayMark>(
  marks: T[],
  max: number = MAX_DAY_MARKS,
): T[] {
  const multi = marks.filter((m) => !(m.startingDay && m.endingDay));
  const single = marks.filter((m) => m.startingDay && m.endingDay);
  return [...multi, ...single].slice(0, max);
}
