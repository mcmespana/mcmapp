/**
 * @jest-environment jsdom
 */
/**
 * Un arreglo suelto («| Solo: violín», `.cue`) pasa de página con la sección
 * que anuncia: `wholeUnits` los junta y el `turn` va en el arreglo. Antes la
 * estrofa pasaba a la página siguiente y el arreglo se quedaba solo al pie de
 * la anterior (iPad 6 en horizontal, El Tamborilero, 10/12/2026).
 */
import { SHEET_CSS, SHEET_LAYOUT_JS } from '@/utils/songSheetLayout';

interface Unit {
  head: Element;
  els: Element[];
}

function units(html: string) {
  document.body.innerHTML = `<div class="sheet">${html}</div>`;
  const win: {
    __SONG_LAYOUT__?: { wholeUnits: (sheet: Element) => Unit[] };
  } = {};
  // `document` indefinido: el script solo registra la API (como en
  // `songSheetLayout.test.ts`); `wholeUnits` trabaja con la hoja que recibe.
  new Function('window', 'document', SHEET_LAYOUT_JS)(win, undefined);
  const t = (e: Element) => e.getAttribute('data-t');
  return win
    .__SONG_LAYOUT__!.wholeUnits(document.querySelector('.sheet')!)
    .map((u) => ({ head: t(u.head), els: u.els.map(t) }));
}

beforeEach(() => {
  // jsdom no maqueta: lo que no lleva `hidden` está a la vista.
  jest.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (
    this: Element,
  ) {
    return (this.closest('[hidden]')
      ? []
      : [{ height: 10 }]) as unknown as DOMRectList;
  });
});
afterEach(() => jest.restoreAllMocks());

it('el arreglo suelto va con la sección de detrás, y el `turn` en él', () => {
  expect(
    units(
      '<section class="sec note cue" data-t="intro"></section>' +
        '<section class="sec chorus cued" data-t="coro"></section>' +
        '<section class="sec verse" data-t="1"></section>' +
        '<section class="sec note cue" data-t="a"></section>' +
        '<section class="sec note cue cued" data-t="b"></section>' +
        '<section class="sec chorus rep cued" data-t="rep"><div class="rep-full">' +
        '<div class="rep-one" data-t="vuelta1"></div><div class="rep-one" data-t="vuelta2"></div>' +
        '</div></section>' +
        '<section class="sec note" data-t="final"></section>',
    ),
  ).toEqual([
    { head: 'intro', els: ['intro', 'coro'] },
    { head: '1', els: ['1'] },
    // Dos arreglos seguidos van juntos con la primera vuelta del estribillo.
    { head: 'a', els: ['a', 'b', 'vuelta1'] },
    { head: 'vuelta2', els: ['vuelta2'] },
    { head: 'final', els: ['final'] },
  ]);
});

it('si lo que anuncia no se ve (sin acordes, el solo), va con lo siguiente a la vista', () => {
  expect(
    units(
      '<section class="sec note cue" data-t="solo"></section>' +
        '<section class="sec instrumental cued" data-t="inst" hidden></section>' +
        '<section class="sec verse" data-t="2"></section>' +
        '<section class="sec note cue" data-t="último"></section>' +
        '<section class="sec instrumental cued" data-t="cierre" hidden></section>',
    ),
  ).toEqual([
    { head: 'solo', els: ['solo', '2'] },
    { head: 'último', els: ['último'] },
  ]);
});

it('la hoja lo pega a su sección y no lo deja al pie de una columna', () => {
  expect(SHEET_CSS).toContain(
    'body .sheet > .sec.cue + .sec.cued { margin-top: var(--gap-line); }',
  );
  expect(SHEET_CSS).toMatch(/\.sec\.cue \{ break-after: avoid;/);
});
