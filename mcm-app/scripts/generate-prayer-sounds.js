#!/usr/bin/env node
/**
 * Genera en `.wav` los sonidos del temporizador de oración, con la MISMA
 * síntesis que usa la app (`utils/prayerSounds.ts`).
 *
 *   node scripts/generate-prayer-sounds.js <carpeta> [--preview]
 *
 * - Sin `--preview`: una campanada de cada sonido, recortada a 29 s como
 *   pide iOS para el sonido de un aviso local. La usa la rama nativa 2.7
 *   (`assets/sounds/`) para que el gong de la pantalla bloqueada suene igual.
 * - Con `--preview`: el final de un rato (tres campanadas) de cada sonido y
 *   unos segundos de cada fondo, para escucharlos sin abrir la app.
 *
 * `utils/prayerSounds.ts` es TypeScript: se empaqueta al vuelo con esbuild.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { buildSync } = require('esbuild');

const outDir = process.argv[2];
const preview = process.argv.includes('--preview');
if (!outDir) {
  console.error(
    'Uso: node scripts/generate-prayer-sounds.js <carpeta> [--preview]',
  );
  process.exit(1);
}

const tmp = path.join(os.tmpdir(), `prayer-sounds-${process.pid}.js`);
buildSync({
  entryPoints: [path.join(__dirname, '..', 'utils', 'prayerSounds.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: tmp,
  logLevel: 'silent',
});
const S = require(tmp);
fs.unlinkSync(tmp);
fs.mkdirSync(outDir, { recursive: true });

const SR = 44100;

function save(name, samples) {
  const file = path.join(outDir, `${name}.wav`);
  fs.writeFileSync(file, S.encodeWav(samples, SR));
  console.log(`  ${file}`);
}

for (const id of S.PRAYER_SOUND_IDS) {
  const bell = S.renderBell(id, SR);
  if (!preview) {
    save(`oracion-${id}`, bell.slice(0, 29 * SR));
    continue;
  }
  // El final de un rato: tres campanadas cada 4,5 s, cada una más suave.
  const gap = Math.floor(4.5 * SR);
  const out = new Float32Array(bell.length + gap * 2);
  [1, 0.75, 0.55].forEach((g, k) => {
    for (let i = 0; i < bell.length; i++) out[k * gap + i] += bell[i] * g;
  });
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i] *= 0.9 / peak;
  save(`final-${id}`, out);
}

if (preview) {
  for (const id of S.PRAYER_AMBIENT_IDS) {
    const loop = S.renderAmbient(id, SR);
    if (!loop) continue;
    // Dos vueltas seguidas: así se oye que la costura no se nota.
    const out = new Float32Array(loop.length * 2);
    out.set(loop, 0);
    out.set(loop, loop.length);
    save(`fondo-${id}`, out);
  }
}
