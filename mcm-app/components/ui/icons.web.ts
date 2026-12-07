// Web: los iconos de `@expo/vector-icons` funcionan (la fuente la sirve el
// export como @font-face). En iOS y Android, ver `icons.ts`.
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Ionicons from '@expo/vector-icons/Ionicons';

export { MaterialIcons, Ionicons };

/**
 * Las dos fuentes de iconos, cargadas UNA vez y lo antes posible.
 *
 * Por qué (pasada Emil, `fix-layout-shift`, 03/12/2026): en web, un icono de
 * `@expo/vector-icons` que se monta ANTES de tener su fuente pinta un
 * `<Text />` vacío (0 × 0) y, al llegar la fuente, aparece de golpe. En
 * Inicio eso empujaba toda la página 22 px hacia abajo y corría 20 px el
 * texto de «Evalúa la app» justo cuando ya se podía tocar. El componente
 * mira `Font.isLoaded()` al construirse: si la fuente ya está, nace con su
 * tamaño y no salta nada. `app/_layout.tsx` espera esta promesa (con tope)
 * antes del primer pintado, y `app/+html.tsx` precarga los dos ficheros en
 * paralelo al JS para que esa espera sea, en la práctica, cero.
 */
let ready: Promise<void> | null = null;
export function iconFontsReady(): Promise<void> {
  if (!ready) {
    ready = Promise.all([MaterialIcons.loadFont(), Ionicons.loadFont()]).then(
      () => undefined,
      () => undefined, // Sin fuente se pintan como hasta ahora: no bloquea.
    );
  }
  return ready;
}
