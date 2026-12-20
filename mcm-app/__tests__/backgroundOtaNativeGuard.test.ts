// Guardarraíl: los módulos nativos de la OTA en segundo plano NO pueden
// importarse a pelo. Una OTA lleva este JS a binarios que no los traen y
// `requireNativeModule` revienta el arranque. Se cargan solo si el binario
// los tiene (`requireOptionalNativeModule`), en `services/backgroundOta.ts`.
import fs from 'fs';
import path from 'path';

const ROOTS = ['app', 'components', 'contexts', 'hooks', 'services', 'utils'];
const NATIVE = ['expo-task-manager', 'expo-background-task'];

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return files(p);
    return /\.(ts|tsx)$/.test(e.name) ? [p] : [];
  });
}

describe('OTA en segundo plano: módulos nativos opcionales', () => {
  const root = path.join(__dirname, '..');
  const all = ROOTS.flatMap((r) => files(path.join(root, r)));

  it.each(NATIVE)('nadie hace `import … from "%s"` (solo tipos)', (mod) => {
    const offenders = all.filter((f) => {
      const src = fs.readFileSync(f, 'utf8');
      const re = new RegExp(
        `^import\\s+(?!type\\b)[^;]*from\\s+['"]${mod}['"]`,
        'm',
      );
      return re.test(src);
    });
    expect(offenders.map((f) => path.relative(root, f))).toEqual([]);
  });

  it('backgroundOta.ts pregunta antes si el binario tiene los módulos', () => {
    const src = fs.readFileSync(
      path.join(root, 'services/backgroundOta.ts'),
      'utf8',
    );
    expect(src).toContain("requireOptionalNativeModule('ExpoTaskManager')");
    expect(src).toContain("requireOptionalNativeModule('ExpoBackgroundTask')");
  });
});
