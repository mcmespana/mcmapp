/**
 * Lo que se ejecuta al cargar el bundle, antes de pintar nada. Lo importa el
 * primero `app/_layout.tsx`.
 *
 * Con `inlineRequires` (metro.config.js) un `import { x } from 'm'` no ejecuta
 * `m` hasta que se usa `x`; un import SIN nombre, como estos, se ejecuta en su
 * sitio y en este orden. Sentry va el primero para recoger también los fallos
 * del arranque.
 */
import '@/utils/sentry';
import '@/utils/observe'; // después de Sentry: mira si está encendido
import '@/services/backgroundOta'; // `defineTask`
import '@/notifications/NotificationHandler'; // qué hacer con un aviso con la app abierta
