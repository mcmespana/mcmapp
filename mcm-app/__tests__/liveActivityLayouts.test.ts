/**
 * Guardarraíl de los layouts de Live Activities (`widgets/*.tsx`).
 *
 * Llevan la directiva `'widget'`: se compilan aparte y corren en la extensión
 * de widgets, aislados. Si usan algo declarado fuera de la función (una
 * constante del fichero, un token de `constants/`), compilan igual y
 * revientan en el iPhone con «Can't find variable». Esto lo para antes.
 */
import fs from 'fs';
import path from 'path';
import { PRAYER_NIGHT } from '@/components/contigo/theme';

const DIR = path.join(__dirname, '..', 'widgets');
const FILES = fs.readdirSync(DIR).filter((f) => f.endsWith('.tsx'));

/** Lo único que un layout puede usar de fuera. */
const ALLOWED_IMPORTS = new Set([
  '@expo/ui/swift-ui',
  '@expo/ui/swift-ui/modifiers',
  'expo-widgets',
]);

it('hay layouts que vigilar', () => {
  expect(FILES).toEqual(
    expect.arrayContaining([
      'PrayerTimerActivity.tsx',
      'HorarioEventoActivity.tsx',
      'CoroEnVivoActivity.tsx',
    ]),
  );
});

describe.each(FILES)('%s', (file) => {
  const src = fs.readFileSync(path.join(DIR, file), 'utf8');
  const name = file.replace(/\.tsx$/, '');

  it("la función lleva 'widget' como primera instrucción", () => {
    expect(src).toMatch(
      new RegExp(`const ${name} = \\([\\s\\S]*?\\) => \\{\\s*'widget';`),
    );
  });

  it('solo importa Expo UI y expo-widgets', () => {
    for (const m of src.matchAll(/from '([^']+)'/g)) {
      expect(ALLOWED_IMPORTS.has(m[1])).toBe(true);
    }
  });

  it('no declara nada fuera de la función (salvo tipos)', () => {
    const topLevel = src
      .split('\n')
      .filter((l) => /^(const|let|var|function|class) /.test(l))
      .map((l) => l.split(/[ =(:]/)[1]);
    expect(topLevel).toEqual([name]);
  });

  it('se registra con su propio nombre', () => {
    expect(src).toMatch(new RegExp(`createLiveActivity<\\w+>\\(\\s*'${name}'`));
  });
});

it('el rato de oración usa los colores de su noche', () => {
  const src = fs.readFileSync(
    path.join(DIR, 'PrayerTimerActivity.tsx'),
    'utf8',
  );
  expect(src).toContain(`'${PRAYER_NIGHT.accent}'`);
  expect(src).toContain(`'${PRAYER_NIGHT.text}'`);
  expect(src).toContain(`'${PRAYER_NIGHT.textSec}'`);
  expect(src).toContain(`'${PRAYER_NIGHT.bg}'`);
});
