/**
 * Sacar de Contigo lo que es de cada uno (`services/contigoExport.ts` y
 * `utils/contigoExport.ts`): todo lo escrito y subrayado que hay en el móvil
 * llega al documento, tal cual, y solo lo que se ha pedido. Quien exporta suele hacerlo
 * para guardarlo antes de cambiar de móvil: lo que falte aquí, lo pierde.
 *
 * `shareExportPdf` en el móvil no se prueba: carga `expo-print` con un
 * `import()` dinámico, que Jest no sabe ejecutar en este proyecto. Lo que va
 * dentro del PDF (`exportAsHtml`) sí.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Share } from 'react-native';
import { loadExportDays, shareExportText } from '@/services/contigoExport';
import { BOOKMARKS_KEY } from '@/utils/contigoBookmarks';
import { exportAsHtml, exportAsText } from '@/utils/contigoExport';
import {
  gratefulItemsToSave,
  REVISION_FOCUS_KEY,
  secondStepToSave,
  type RevisionFocus,
} from '@/utils/contigoRevision';

jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system/legacy', () => ({}));

/** Las cinco lecturas que se pueden subrayar (escritas a mano: si el código
 *  se deja una, esto lo tiene que notar). */
const READINGS = ['evangelio', 'comentario', 'lectura1', 'salmo', 'lectura2'];

const ALL = { highlights: true, revisions: true };

/** Guarda una revisión como lo hace la pantalla. */
const saveRevision = (
  date: string,
  r: {
    mode?: 'list' | 'free';
    items?: string[];
    free?: string;
    focus?: RevisionFocus;
    revision?: string;
    perdon?: string;
  },
) => {
  const mode = r.mode ?? 'list';
  const focus = r.focus ?? 'ambos';
  return AsyncStorage.setItem(
    `@contigo_revision_${date}`,
    JSON.stringify({
      date,
      type: 'grateful',
      grateful: {
        mode,
        items: gratefulItemsToSave(mode, r.items ?? [], r.free ?? ''),
        ...secondStepToSave(focus, r.revision ?? '', r.perdon ?? ''),
        focus,
      },
      ts: 1,
    }),
  );
};

const hl = (text: string) => ({
  start: 0,
  end: text.length,
  color: 'sun',
  text,
});

beforeEach(async () => {
  await AsyncStorage.clear();
  // El simulacro común de AsyncStorage no trae `multiGet`.
  Object.assign(AsyncStorage, {
    multiGet: async (keys: string[]) =>
      Promise.all(keys.map(async (k) => [k, await AsyncStorage.getItem(k)])),
  });
});

describe('no se queda nada fuera', () => {
  it('sale todo lo escrito en el examen, en lista o en texto libre', async () => {
    await saveRevision('2026-11-02', {
      items: ['la familia', '', 'el coro', 'la lluvia', 'un café'],
      revision: 'He llegado tarde',
      perdon: 'Por el mal genio',
    });
    await saveRevision('2026-11-03', {
      mode: 'free',
      free: 'Por este día entero',
      focus: 'perdon',
      perdon: 'Por no escuchar',
    });
    const text = exportAsText(await loadExportDays(ALL));
    const html = exportAsHtml(await loadExportDays(ALL));
    for (const frase of [
      'la familia',
      'el coro',
      'la lluvia',
      'un café',
      'He llegado tarde',
      'Por el mal genio',
      'Por este día entero',
      'Por no escuchar',
    ]) {
      expect(text).toContain(frase);
      expect(html).toContain(frase);
    }
  });

  it('un día en el que solo se pidió perdón también sale', async () => {
    await saveRevision('2026-11-02', { focus: 'perdon', perdon: 'Por callar' });
    expect(exportAsText(await loadExportDays(ALL))).toContain('Por callar');
  });

  it('salen los subrayados de todas las lecturas, también los de la primera versión', async () => {
    await AsyncStorage.setItem(
      BOOKMARKS_KEY,
      JSON.stringify([
        {
          date: '2026-11-02',
          bookmarkedAt: 1,
          readings: { evangelio: { texto: 'x', cita: 'Lc 14,12-14' } },
          highlights: Object.fromEntries(
            READINGS.map((s) => [s, [`vieja ${s}`, hl(`nueva ${s}`)]]),
          ),
        },
      ]),
    );
    const text = exportAsText(await loadExportDays(ALL));
    for (const s of READINGS) {
      expect(text).toContain(`«vieja ${s}»`);
      expect(text).toContain(`«nueva ${s}»`);
    }
    expect(text).toContain('Lc 14,12-14');
  });

  it('un día con subrayados y examen sale junto y con las dos cosas', async () => {
    await AsyncStorage.setItem(
      BOOKMARKS_KEY,
      JSON.stringify([
        {
          date: '2026-11-02',
          bookmarkedAt: 1,
          readings: null,
          highlights: { salmo: [hl('El Señor es mi pastor')] },
        },
      ]),
    );
    await saveRevision('2026-11-02', { items: ['la mesa'] });
    const days = await loadExportDays(ALL);
    expect(days).toHaveLength(1);
    expect(exportAsText(days)).toContain('El Señor es mi pastor');
    expect(exportAsText(days)).toContain('la mesa');
  });

  it('un día estropeado no se lleva por delante a los demás', async () => {
    await saveRevision('2026-11-01', { items: ['antes'] });
    await AsyncStorage.setItem('@contigo_revision_2026-11-02', '{a medias');
    await saveRevision('2026-11-03', { items: ['después'] });
    // Esta clave empieza igual, pero es un ajuste, no un día.
    await AsyncStorage.setItem(REVISION_FOCUS_KEY, 'ambos');
    const days = await loadExportDays(ALL);
    expect(days.map((d) => d.date)).toEqual(['2026-11-03', '2026-11-01']);
  });

  it('una revisión sin fecha dentro va al día con el que se guardó', async () => {
    await AsyncStorage.setItem(
      '@contigo_revision_2026-11-02',
      JSON.stringify({ grateful: { items: ['la paz'] } }),
    );
    const [day] = await loadExportDays(ALL);
    expect(day).toMatchObject({ date: '2026-11-02', grateful: ['la paz'] });
  });

  it('lo que no se ha marcado para exportar no sale: el examen es íntimo', async () => {
    await saveRevision('2026-11-02', {
      items: ['algo mío'],
      perdon: 'secreto',
    });
    await AsyncStorage.setItem(
      BOOKMARKS_KEY,
      JSON.stringify([
        {
          date: '2026-11-02',
          bookmarkedAt: 1,
          readings: null,
          highlights: { salmo: [hl('El Señor es mi pastor')] },
        },
      ]),
    );
    const text = exportAsText(
      await loadExportDays({ highlights: true, revisions: false }),
    );
    expect(text).toContain('El Señor es mi pastor');
    expect(text).not.toContain('algo mío');
    expect(text).not.toContain('secreto');
  });
});

it('en el PDF, lo escrito con símbolos o en varias líneas se lee entero', async () => {
  await saveRevision('2026-11-02', {
    items: ['Ana & Luis <3 siempre'],
    revision: 'Primera línea\nSegunda línea',
  });
  const html = exportAsHtml(await loadExportDays(ALL));
  // Sin escapar, el navegador se comería desde «<3» en adelante.
  expect(html).toContain('Ana &amp; Luis &lt;3 siempre');
  expect(html).toContain('Primera línea<br>Segunda línea');
});

it('al compartir como texto va el texto entero', async () => {
  await saveRevision('2026-11-02', { items: ['la familia'] });
  await saveRevision('2026-11-03', { items: ['el coro'] });
  const share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  const days = await loadExportDays(ALL);
  await shareExportText(days, jest.fn());
  expect(share.mock.calls[0][0]).toMatchObject({ message: exportAsText(days) });
  share.mockRestore();
});
