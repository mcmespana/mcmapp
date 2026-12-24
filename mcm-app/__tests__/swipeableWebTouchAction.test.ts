/**
 * Guardarraíl: en web, una fila deslizable (`ReanimatedSwipeable`) tiene que
 * dejar desplazar la lista con el dedo.
 *
 * Con react-native-gesture-handler 3.3.0 el `touchAction="pan-y"` que el
 * propio Swipeable pone en su `GestureDetector` se pierde al aplicar la config
 * del gesto, y el handler deja `touch-action: none` en la fila: en el móvil,
 * por web, «Tu selección» y las listas del cantoral no hacían scroll
 * (24/12/2026, con el coro cantando). Los tests de Jest corren con el
 * `Platform` de iOS y no lo ven.
 *
 * Lo tapa `patches/react-native-gesture-handler+<versión>.patch`
 * (`touchAction: 'pan-y'` en la config del pan). Si sale en rojo tras subir
 * la librería: o el parche ya no aplica (rehazlo con
 * `npx patch-package react-native-gesture-handler`) o la versión nueva ya lo
 * arregla (compruébalo en un móvil por web antes de borrar esto).
 */
import fs from 'fs';
import path from 'path';

const PKG = path.join(
  __dirname,
  '..',
  'node_modules',
  'react-native-gesture-handler',
);
const FILES = [
  'src/components/ReanimatedSwipeable/ReanimatedSwipeable.tsx',
  'lib/module/components/ReanimatedSwipeable/ReanimatedSwipeable.js',
];

describe('ReanimatedSwipeable en web', () => {
  it.each(FILES)('%s deja el desplazamiento vertical al navegador', (rel) => {
    const src = fs.readFileSync(path.join(PKG, rel), 'utf8');
    const panConfig = src.slice(src.indexOf('const panConfig'));
    expect(panConfig.slice(0, 800)).toMatch(/touchAction: 'pan-y'/);
  });
});
