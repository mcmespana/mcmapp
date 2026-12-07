/**
 * Guardarraíl: una hoja con scroll usa `SheetScrollView`, no `ScrollView`.
 *
 * Desde la 2.7.0 `components/BottomSheet` es la hoja nativa (TrueSheet), y
 * TrueSheet solo coordina el scroll con el arrastre, el teclado y la altura
 * `auto` si conoce el scroll de dentro (`scrollableRef`). `SheetScrollView`
 * se registra solo; un `ScrollView` a pelo no: en el móvil la lista no
 * scrollea bien o el teclado tapa el campo, y en Jest ni en web se nota.
 *
 * La regla es gruesa a propósito: si un fichero monta la hoja y tiene un
 * `<ScrollView`, tiene que usar también `SheetScrollView` (el `ScrollView`
 * restante puede ser uno horizontal o anidado, que no son el de la hoja).
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..');
const DIRS = ['app', 'components'];

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return walk(full);
    return /\.tsx$/.test(e.name) ? [full] : [];
  });
}

const IMPORTS_SHEET =
  /import BottomSheet\b[^;]*from '(@\/components|\.{1,2}(\/\.\.)*)\/BottomSheet'/;

describe('hojas con scroll', () => {
  it('usan SheetScrollView para el scroll de la hoja', () => {
    const offenders = DIRS.flatMap((d) => walk(path.join(ROOT, d)))
      .filter((file) => {
        const src = fs.readFileSync(file, 'utf8');
        return (
          IMPORTS_SHEET.test(src) &&
          /<ScrollView\b/.test(src) &&
          !/<SheetScrollView\b/.test(src)
        );
      })
      .map((file) => path.relative(ROOT, file));
    expect(offenders).toEqual([]);
  });
});
