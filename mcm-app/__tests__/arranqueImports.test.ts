/**
 * Con `inlineRequires` (metro.config.js) un `import { x } from 'm'` no ejecuta
 * `m` hasta que se usa `x`. Lo que tiene que correr al arrancar —Sentry antes
 * que nada, la tarea de la OTA en segundo plano…— necesita un import SIN
 * nombre en `app/_layout.tsx`. Si alguien lo quita, no falla nada a la vista:
 * por eso está este test.
 */
import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '..');
const layout = fs.readFileSync(path.join(root, 'app/_layout.tsx'), 'utf8');
const imports = [...layout.matchAll(/^import\s[^;]*;/gm)].map((m) => m[0]);

it('Sentry es el primer import, y sin nombre', () => {
  expect(imports[0]).toBe("import '@/utils/sentry';");
});

it.each(['@/services/backgroundOta', '../notifications/NotificationHandler'])(
  '%s se ejecuta al cargar el bundle',
  (mod) => {
    expect(imports).toContain(`import '${mod}';`);
  },
);
