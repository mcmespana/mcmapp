/**
 * La hoja (un WebView) no se puede desmontar por un cambio de modo: un
 * remontaje recarga la canción, la hoja recargada vuelve a avisar de sus
 * páginas y, si eso cambia el modo otra vez, la letra parpadea en bucle o no
 * sale (iPad, usuario, 8/12/2026). En el detalle, el deslizar entre canciones
 * se apaga con `.enabled(canSwipe)`, nunca quitando el `GestureDetector`.
 */
import fs from 'fs';
import path from 'path';

const src = fs.readFileSync(
  path.join(__dirname, '..', 'app', 'screens', 'SongDetailScreen.tsx'),
  'utf8',
);

it('la letra del detalle no entra y sale del GestureDetector según el estado', () => {
  expect(src).not.toMatch(/canSwipe\s*\?\s*\(?\s*<GestureDetector/);
  expect(src).not.toMatch(
    /(paged|hasPrev|hasNext)\s*\?\s*\(?\s*<GestureDetector/,
  );
  expect(src).toMatch(
    /<GestureDetector gesture=\{songSwipe\}>\{contentView\}<\/GestureDetector>/,
  );
});
