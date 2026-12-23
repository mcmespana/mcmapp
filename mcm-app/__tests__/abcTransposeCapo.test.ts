/**
 * Partituras ABC con cejilla (10/12/2026): se guardan en el tono de los
 * acordes (`{key:}`, sin cejilla) y en nota real; la app las pinta en lo que
 * suena, tono + cejilla (`abcTransposeFor`, zona espejo con MCM Cantoral).
 * Lo que se blinda aquí: el camino corto (nunca se va de octava), que la
 * etiqueta del instrumento no cambia nada (una trompeta en Si♭ se guarda ya
 * en nota real, como el himno) y que el PDF de la playlist hace lo mismo
 * que la hoja, también con la cejilla cambiada a mano.
 */
import { abcTransposeFor, renderSongDocument } from '@/utils/songDocument';
import { buildPlaylistPdfHtml } from '@/utils/playlistPdfHtml';

const RIFF = ['X:1', 'L:1/8', 'K:Am', 'A2 c2 e2 | a4 |]'];
const song = (label: string) =>
  [
    '{title: Himno}',
    '{key: Am}',
    '[Am]Letra de [E]prueba',
    '',
    `{start_of_abc: ${label}}`,
    ...RIFF,
    '{end_of_abc}',
  ].join('\n');

const style = {
  fontSize: 1,
  fontFamily: 'system-ui',
  isDark: false,
  chordsVisible: true,
  arrangementsVisible: true,
  compact: false,
  verseNumbers: true,
  chorusStyle: 'negrita',
  chorusLabel: true,
  airy: false,
  paged: false,
  topPadding: 16,
  bottomPadding: 40,
} as const;

const trOf = (html: string) => {
  const m = html.match(/class="abc"[^>]*?data-tr="(-?\d+)"/);
  return m ? Number(m[1]) : 0;
};

const sheet = (cho: string, transpose: number, capo?: number) =>
  trOf(
    renderSongDocument(cho, {
      style,
      currentTranspose: transpose,
      notation: 'EN',
      key: 'Am',
      capo,
    }).html,
  );

describe('abcTransposeFor', () => {
  it('siempre por el camino corto, de −6 a +5', () => {
    for (let t = -12; t <= 12; t++) {
      for (const capo of [undefined, 0, 1, 2, 3, 5, 7, 9, 11]) {
        const n = abcTransposeFor(t, capo);
        expect(n).toBeGreaterThanOrEqual(-6);
        expect(n).toBeLessThanOrEqual(5);
        // Y es la misma nota: mismo resto en 12.
        const want = t + (capo && capo > 0 ? capo : 0);
        expect((((n - want) % 12) + 12) % 12).toBe(0);
      }
    }
  });

  it('sin cejilla es el transporte tal cual', () => {
    expect(abcTransposeFor(0, undefined)).toBe(0);
    expect(abcTransposeFor(2, 0)).toBe(2);
    expect(abcTransposeFor(-3, undefined)).toBe(-3);
  });

  it('una cejilla negativa (dato roto) no cuenta', () => {
    expect(abcTransposeFor(1, -2)).toBe(1);
  });

  it('una octava entera es no mover nada', () => {
    expect(abcTransposeFor(12, undefined)).toBe(0);
    expect(abcTransposeFor(5, 7)).toBe(0);
  });

  it('«como los acordes» (teclado que transporta) ignora la cejilla', () => {
    expect(abcTransposeFor(0, 3, false)).toBe(0);
    expect(abcTransposeFor(-2, 5, false)).toBe(-2);
  });
});

describe('hoja de canción', () => {
  it('la cejilla sube la partitura aunque no se transporte', () => {
    expect(sheet(song('Violín'), 0)).toBe(0);
    expect(sheet(song('Violín'), 0, 2)).toBe(2);
    expect(sheet(song('Violín'), -1, 2)).toBe(1);
  });

  it('la trompeta (Si♭) va en nota real: igual que cualquier otro instrumento', () => {
    for (const [t, capo] of [
      [0, undefined],
      [0, 3],
      [2, 4],
      [-5, 1],
    ] as const) {
      expect(sheet(song('Trompeta'), t, capo)).toBe(
        sheet(song('Flauta'), t, capo),
      );
    }
    expect(sheet(song('Trompeta en Si♭'), 0, 3)).toBe(3);
  });

  it('transporte + cejilla que pasan de una octava se quedan cerca', () => {
    // +4 y cejilla 4 = +8 → −4, no ocho semitonos arriba.
    expect(sheet(song('Violín'), 4, 4)).toBe(-4);
  });
});

describe('PDF de la playlist', () => {
  const pdf = (s: Record<string, unknown>) =>
    buildPlaylistPdfHtml({
      playlistName: 'Misa',
      songs: [{ title: 'Himno', key: 'Am', content: song('Trompeta'), ...s }],
      notation: 'ES',
      pageBreakPerSong: false,
      showChords: true,
      lyricsFontPt: 13,
      printedDate: '',
    });

  it('la partitura sigue al tono y a la cejilla, como en la app', () => {
    expect(trOf(pdf({}))).toBe(0);
    expect(trOf(pdf({ capo: 2 }))).toBe(2);
    expect(trOf(pdf({ capo: 2, transpose: 1 }))).toBe(3);
  });

  it('manda la cejilla cambiada a mano, también si la quita', () => {
    expect(trOf(pdf({ capo: 2, capoOverride: 5 }))).toBe(5);
    expect(trOf(pdf({ capo: 2, capoOverride: 0 }))).toBe(0);
    expect(trOf(pdf({ capo: 2, capoOverride: null }))).toBe(2);
  });
});
