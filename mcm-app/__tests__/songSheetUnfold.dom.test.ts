/**
 * @jest-environment jsdom
 */
/**
 * Un estribillo plegado solo se lee si en su misma página está el
 * estribillo entero. En la página 3 de una canción larga quedaba
 * «ESTRIBILLO · Que solo intento…» con el estribillo en la 1, y había que
 * tocarlo para leerlo (usuario, 14/12/2026). `unfoldAlone` despliega el
 * primero de esa página; los demás de la misma página se leen en él.
 */
import { SHEET_LAYOUT_JS } from '@/utils/songSheetLayout';

type Lay = { k: number; colW: number; gap: number };

function api() {
  const win: {
    __SONG_LAYOUT__?: {
      unfoldAlone: (sheet: Element, lay: Lay) => boolean;
    };
  } = {};
  // Sin `addEventListener`: el script solo registra la API, sin maquetar.
  const doc = {
    body: document.body,
    querySelector: (s: string) => document.querySelector(s),
    querySelectorAll: (s: string) => document.querySelectorAll(s),
  };
  new Function('window', 'document', SHEET_LAYOUT_JS)(win, doc);
  return win.__SONG_LAYOUT__!;
}

/** Una sección en la columna `col` (con columnas de 100 px y 2 por página). */
const orig = (i: number, col: number, extra = '') =>
  `<section class="sec chorus" data-i="${i}" data-col="${col}"${extra}><div class="lbl">Estribillo</div><div class="ln ly">Letra</div></section>`;
const rep = (i: number, of: number, col: number, open = false) =>
  `<section class="sec chorus rep" data-i="${i}" data-n="1" data-of="${of}" data-col="${col}">` +
  `<div class="rep-full"><div class="rep-one"><div class="lbl">Estribillo</div><div class="ln ly">Letra</div></div></div>` +
  `<details class="rep-fold"${open ? ' open' : ''}><summary><span class="lbl">Estribillo</span></summary></details></section>`;
const verse = (i: number, col: number) =>
  `<section class="sec verse" data-i="${i}" data-col="${col}"><div class="ln ly">Estrofa</div></section>`;

function unfolded(html: string, cls = 'auto-compact') {
  document.body.className = cls;
  document.body.innerHTML = `<div class="sheet">${html}</div>`;
  const sheet = document.querySelector('.sheet')!;
  const changed = api().unfoldAlone(sheet, { k: 2, colW: 100, gap: 0 });
  const list = [...sheet.querySelectorAll('.sec.unfold')].map((e) =>
    Number(e.getAttribute('data-i')),
  );
  return { changed, list };
}

beforeEach(() => {
  // jsdom no maqueta: cada cosa está en la columna de su sección.
  jest.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (
    this: Element,
  ) {
    if (this.closest('[hidden]')) return [] as unknown as DOMRectList;
    const col = Number(this.closest('[data-col]')?.getAttribute('data-col'));
    return [
      { height: 10, left: (col || 0) * 100 + 1, top: 0, bottom: 10 },
    ] as unknown as DOMRectList;
  });
  jest
    .spyOn(Element.prototype, 'getBoundingClientRect')
    .mockImplementation(
      () => ({ left: 0, top: 0, right: 0, bottom: 0 }) as DOMRect,
    );
});
afterEach(() => jest.restoreAllMocks());

it('con el estribillo entero en la misma página, se queda plegado', () => {
  expect(unfolded(orig(0, 0) + verse(1, 0) + rep(2, 0, 1))).toEqual({
    changed: false,
    list: [],
  });
});

it('en otra página, el primero se despliega y el resto de esa página se lee en él', () => {
  expect(
    unfolded(
      orig(0, 0) +
        verse(1, 1) +
        rep(2, 0, 2) +
        verse(3, 2) +
        rep(4, 0, 3) +
        verse(5, 4) +
        rep(6, 0, 4),
    ),
  ).toEqual({ changed: true, list: [2, 6] });
});

it('cada plegado mira SU estribillo, no otro', () => {
  expect(
    unfolded(orig(0, 0) + orig(1, 2) + verse(2, 2) + rep(3, 0, 3)),
  ).toEqual({ changed: true, list: [3] });
});

it('un estribillo que no se ve (dentro de lo plegado) no cuenta', () => {
  expect(unfolded(orig(0, 0, ' hidden') + rep(1, 0, 1)).list).toEqual([1]);
});

it('uno abierto a mano se lee: los de su página siguen plegados', () => {
  expect(unfolded(orig(0, 0) + rep(1, 0, 2, true) + rep(2, 0, 3)).list).toEqual(
    [],
  );
});

it('sin vista plegada (ni compacta ni columnas), nada', () => {
  expect(unfolded(orig(0, 0) + rep(1, 0, 2), '')).toEqual({
    changed: false,
    list: [],
  });
  expect(unfolded(orig(0, 0) + rep(1, 0, 2), 'compact').list).toEqual([1]);
});
