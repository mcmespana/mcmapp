import { capDayMarks, MAX_DAY_MARKS } from '@/utils/calendarDayMarks';

const single = (color: string) => ({
  startingDay: true,
  endingDay: true,
  color,
});
const middle = (color: string) => ({
  startingDay: false,
  endingDay: false,
  color,
});

describe('capDayMarks', () => {
  it('con 11 eventos en un día pinta como mucho el tope de rayas', () => {
    const marks = Array.from({ length: 11 }, (_, i) => single(`#${i}`));
    expect(capDayMarks(marks)).toHaveLength(MAX_DAY_MARKS);
  });

  it('las de varios días van antes, para no cortar una convivencia', () => {
    const marks = [single('a'), single('b'), single('c'), middle('larga')];
    expect(capDayMarks(marks).map((m) => m.color)).toEqual(['larga', 'a', 'b']);
  });

  it('por debajo del tope no quita nada', () => {
    const marks = [single('a'), middle('b')];
    expect(capDayMarks(marks)).toHaveLength(2);
  });
});
