/** Cómo se abre el formulario de oración según lo guardado ese día. */
import { PRESET_MINUTES, prayerFormFor } from '@/utils/prayerForm';

it('un día sin nada se abre vacío', () => {
  for (const rec of [null, undefined, {}])
    expect(prayerFormFor(rec)).toEqual({
      feelings: [],
      duration: null,
      isCustom: false,
    });
});

it('una duración con botón propio no es personalizada; otra, sí', () => {
  const rec = (m: number) => ({ prayerDone: true, prayerDurationMinutes: m });
  expect(prayerFormFor(rec(PRESET_MINUTES[0]))).toMatchObject({
    duration: PRESET_MINUTES[0],
    isCustom: false,
  });
  expect(prayerFormFor(rec(25))).toMatchObject({
    duration: 25,
    isCustom: true,
  });
});

it('los minutos sin la oración hecha no cuentan', () => {
  expect(
    prayerFormFor({ prayerDone: false, prayerDurationMinutes: 8 }).duration,
  ).toBeNull();
});
