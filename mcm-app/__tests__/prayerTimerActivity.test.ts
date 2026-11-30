/**
 * Guardarraíl del layout de la Live Activity del rato de oración
 * (`widgets/PrayerTimerActivity.tsx`).
 *
 * Ese layout lleva la directiva `'widget'`: se compila aparte y corre en la
 * extensión de widgets, aislado. Si usa algo declarado fuera de la función
 * (una constante del fichero, un token de `constants/`), compila igual y
 * revienta en el iPhone con «Can't find variable». Esto lo para antes.
 */
import fs from 'fs';
import path from 'path';
import { PRAYER_NIGHT } from '@/components/contigo/theme';

const FILE = path.join(__dirname, '..', 'widgets', 'PrayerTimerActivity.tsx');
const src = fs.readFileSync(FILE, 'utf8');

/** Lo que el layout puede usar de fuera: componentes y modificadores de Expo UI. */
const ALLOWED_IMPORTS = new Set([
  '@expo/ui/swift-ui',
  '@expo/ui/swift-ui/modifiers',
  'expo-widgets',
]);

describe('layout de la Live Activity del rato de oración', () => {
  it("la función lleva 'widget' como primera instrucción", () => {
    expect(src).toMatch(
      /const PrayerTimerActivity = \([\s\S]*?\) => \{\s*'widget';/,
    );
  });

  it('solo importa Expo UI y expo-widgets', () => {
    const imports = [...src.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
    for (const i of imports) expect(ALLOWED_IMPORTS.has(i)).toBe(true);
  });

  it('no declara nada fuera de la función (salvo tipos)', () => {
    const topLevel = src
      .split('\n')
      .filter((l) => /^(const|let|var|function|class) /.test(l))
      .map((l) => l.split(/[ =(:]/)[1]);
    expect(topLevel).toEqual(['PrayerTimerActivity']);
  });

  it('los colores son los de la noche del rato de oración', () => {
    expect(src).toContain(`'${PRAYER_NIGHT.accent}'`);
    expect(src).toContain(`'${PRAYER_NIGHT.text}'`);
    expect(src).toContain(`'${PRAYER_NIGHT.textSec}'`);
  });
});
