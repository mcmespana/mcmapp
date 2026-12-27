/**
 * Con `inlineRequires` (metro.config.js) un `import { x } from 'm'` no ejecuta
 * `m` hasta que se usa `x`. Lo que tiene que correr al arrancar —Sentry antes
 * que nada, la tarea de la OTA en segundo plano…— va sin nombre en
 * `utils/arranque.ts`, que es el primer import de `app/_layout.tsx`. Si alguien
 * lo cambia, no falla nada a la vista: por eso está este test.
 */
import fs from 'fs';
import path from 'path';

const importsOf = (file: string) => {
  const text = fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
  return [...text.matchAll(/^import\s[^;]*;/gm)].map((m) => m[0]);
};

it('el arranque es lo primero que importa el layout', () => {
  expect(importsOf('app/_layout.tsx')[0]).toBe("import '@/utils/arranque';");
});

it('el arranque ejecuta esto, sin nombre y en este orden', () => {
  expect(importsOf('utils/arranque.ts')).toEqual([
    "import '@/utils/sentry';",
    "import '@/utils/observe';",
    "import '@/services/backgroundOta';",
    "import '@/notifications/NotificationHandler';",
  ]);
});
