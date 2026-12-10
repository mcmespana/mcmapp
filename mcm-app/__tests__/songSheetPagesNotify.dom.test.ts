/**
 * @jest-environment jsdom
 */
/**
 * Páginas solas (iPad, `flow`): la hoja avisa a la pantalla de cuántas
 * páginas tiene (`sheet-pages`) SOLO con el resultado final de cada
 * maquetación. Antes avisaba también del estado de paso («1 página» y
 * enseguida «3»): la pantalla cambiaba de modo dos veces, eso remontaba el
 * WebView y la letra parpadeaba en bucle o no salía (usuario, 8/12/2026).
 */
import { SHEET_LAYOUT_JS } from '@/utils/songSheetLayout';

function mount() {
  document.body.className = 'flow';
  document.body.innerHTML =
    '<div class="pager"><div class="sheet"><div class="sec"><div class="ln ly"></div></div></div></div>';
  // jsdom no maqueta: una pantalla ancha en la que la canción no cabe (ni a
  // columnas) y una hoja que, en columnas, se va muy a la derecha.
  Object.defineProperty(window, 'innerWidth', {
    value: 2000,
    configurable: true,
  });
  Object.defineProperty(window, 'innerHeight', {
    value: -10,
    configurable: true,
  });
  const sheet = document.querySelector('.sheet') as HTMLElement;
  Object.defineProperty(sheet, 'scrollWidth', {
    value: 5000,
    configurable: true,
  });
  const sent: { type: string; count?: number }[] = [];
  (window as any).ReactNativeWebView = {
    postMessage: (m: string) => sent.push(JSON.parse(m)),
  };
  new Function(SHEET_LAYOUT_JS)();
  const layout = (window as any).__SONG_LAYOUT__ as { refit: () => void };
  return { sent, layout };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('avisa una vez de las páginas y no repite al volver a maquetar', () => {
  const { sent, layout } = mount();
  jest.advanceTimersByTime(100);
  expect(document.body.classList.contains('autopaged')).toBe(true);
  const pages = sent.filter((m) => m.type === 'sheet-pages');
  expect(pages).toHaveLength(1);
  expect(pages[0].count).toBeGreaterThan(1);
  for (let i = 0; i < 3; i++) {
    layout.refit();
    jest.advanceTimersByTime(100);
  }
  // Mismo resultado: ni «1 página» de paso ni otra vez el mismo aviso.
  expect(sent.filter((m) => m.type === 'sheet-pages')).toHaveLength(1);
});
