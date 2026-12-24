/**
 * El nombre de un archivo no se le enseña a nadie. El 22/12/2026 quien seguía
 * el directo vio «.cho» en toda la lista: las canciones añadidas con el «+»
 * viajaban sin título y quince sitios ponían el archivo en su lugar.
 */
import fs from 'fs';
import path from 'path';
import { songTitle, titleFromFilename } from '@/utils/songTitle';

it('el primer título de verdad, y si no hay, el archivo en limpio', () => {
  expect(songTitle('17.noche.cho', undefined, 'Noche de paz')).toBe(
    'Noche de paz',
  );
  expect(songTitle('17.noche.cho', '17.noche.cho', 'Noche')).toBe('Noche');
  expect(songTitle('17.noche_de_paz.cho')).toBe('Noche de paz');
  expect(titleFromFilename('.cho')).toBe('Canción');
});

/** `x.title ?? x.filename`, `title || filename`… (los tests no cuentan). */
const RAW = /\b\w*[tT]itle\w*\s*(\?\?|\|\|)\s*[\w.!?[\]]*\bfilename\b/;

it('ninguna pantalla pone el archivo donde falta el título', () => {
  const root = path.join(__dirname, '..');
  const bad: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(path.join(root, dir), {
      withFileTypes: true,
    })) {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(rel);
      else if (/\.tsx?$/.test(e.name)) {
        const src = fs.readFileSync(path.join(root, rel), 'utf8');
        const hit = src.replace(/\s+/g, ' ').match(RAW);
        if (hit) bad.push(`${rel}: ${hit[0]}`);
      }
    }
  };
  ['app', 'components', 'contexts', 'hooks', 'screens', 'services', 'utils']
    .filter((d) => fs.existsSync(path.join(root, d)))
    .forEach(walk);
  expect(bad).toEqual([]);
});
