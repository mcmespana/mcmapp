/** La canción del catálogo tal como la abre el editor: sin huecos. */
import { snapshotOf } from '@/utils/songEditor';

it('el número del título no es parte del título, y lo que falta va vacío', () => {
  const s = snapshotOf({ title: '03. Parenostre', filename: 'p.cho' });
  expect(s.title).toBe('Parenostre');
  expect(s).toMatchObject({
    author: '',
    capo: 0,
    content: '',
    youtubeLinks: [],
    otherLinks: [],
    tags: [],
  });
});

it('la cejilla puede venir como texto', () => {
  const song = { title: 'A', filename: 'a.cho', capo: '2' };
  expect(snapshotOf(song as never).capo).toBe(2);
});
