/**
 * @jest-environment jsdom
 */
/**
 * Lo que cuesta abrir una canción en el iPad 6 (11/12/2026): cada
 * maquetación entera de más se notaba al pasar de canción. Aquí, las
 * reglas que la evitan y que se pueden romper sin que se vea nada raro
 * (solo va más lento):
 *
 * - el puente de estilos no vuelve a maquetar si no se mueve la letra (al
 *   cargar, la pantalla manda otra vez el estilo con el que ya se pintó);
 * - `loaded` enseña la hoja en cuanto acaba la maquetación, sin esperar;
 * - una letra web que llega tarde maqueta otra vez; `fonts.ready` sin
 *   ninguna letra que cargar, no.
 *
 * Que la maquetación elige lo mismo que antes lo mira el laboratorio
 * (`node scripts/lab/atril.js`): jsdom no maqueta.
 */
import { DEFAULT_FONT_FAMILY } from '@/constants/songFonts';
import { renderSongDocument, type SongStyleState } from '@/utils/songDocument';
import { SHEET_LAYOUT_JS } from '@/utils/songSheetLayout';

interface Win {
  __SONG_LAYOUT__?: { refit: () => void; loaded?: () => void };
  __SONG_BRIDGE__?: { apply: (s: object) => void };
  ReactNativeWebView?: { postMessage: (m: string) => void };
}
const win = window as unknown as Win;

// La letra de por defecto lleva comillas simples ('Segoe UI'): WebKit las
// devuelve dobles al leer la variable, y el puente no debe verlo como cambio.
const style: SongStyleState = {
  fontSize: 1.25,
  fontFamily: DEFAULT_FONT_FAMILY,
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
};
const cho = ['{title: Prueba}', '', '[C]Una [G]línea', '[Am]Otra [F]más'].join(
  '\n',
);

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  delete win.__SONG_LAYOUT__;
  delete win.__SONG_BRIDGE__;
  delete win.ReactNativeWebView;
});

describe('puente de estilos', () => {
  /** El documento de la canción con su puente en marcha (sin la maquetación). */
  function mount() {
    const { html } = renderSongDocument(cho, {
      style,
      currentTranspose: 0,
      notation: 'EN',
      key: 'C',
    });
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    document.documentElement.replaceWith(
      document.importNode(parsed.documentElement, true),
    );
    const layout = { refit: jest.fn(), loaded: jest.fn() };
    win.__SONG_LAYOUT__ = layout;
    const boot = Array.from(document.querySelectorAll('script'))
      .map((s) => s.textContent ?? '')
      .find((t) => t.includes('window.__SONG_BRIDGE__ ='));
    expect(boot).toBeDefined();
    (0, eval)(boot!);
    return { layout, apply: win.__SONG_BRIDGE__!.apply };
  }

  it('el mismo estilo con el que se pintó no vuelve a maquetar', () => {
    const { layout, apply } = mount();
    apply(style);
    apply({ ...style });
    expect(layout.refit).not.toHaveBeenCalled();
  });

  it('los colores no maquetan; el tamaño de letra sí, una vez', () => {
    const { layout, apply } = mount();
    apply({ ...style, isDark: true });
    apply({ ...style, isDark: true, sheetTheme: 'stage' });
    expect(document.body.classList.contains('theme-dark')).toBe(true);
    expect(layout.refit).not.toHaveBeenCalled();

    apply({ ...style, isDark: true, fontSize: 1.4 });
    apply({ ...style, isDark: true, fontSize: 1.4 });
    expect(layout.refit).toHaveBeenCalledTimes(1);
    expect(
      document.documentElement.style.getPropertyValue('--song-font-size'),
    ).toBe('1.4em');
  });

  it('acordes, vista o columnas sí maquetan', () => {
    const { layout, apply } = mount();
    apply({ ...style, chordsVisible: false });
    apply({ ...style, chordsVisible: false, compact: true });
    apply({ ...style, chordsVisible: false, compact: true, columns: 2 });
    expect(layout.refit).toHaveBeenCalledTimes(3);
  });

  it('`loaded` avisa a la maquetación, sin maquetar', () => {
    const { layout, apply } = mount();
    apply({ loaded: true });
    expect(layout.loaded).toHaveBeenCalledTimes(1);
    expect(layout.refit).not.toHaveBeenCalled();
  });
});

describe('maquetación al cargar', () => {
  type Fonts = {
    addEventListener: jest.Mock;
    ready: { then: jest.Mock };
  };

  /** La maquetación sola, en una hoja mínima que cabe entera (jsdom: alto 0). */
  function mount(fonts?: Fonts) {
    document.head.innerHTML = '';
    document.body.className = 'veil';
    document.body.innerHTML =
      '<div class="pager"><div class="sheet"><div class="sec"><div class="ln ly"></div></div></div></div>';
    Object.defineProperty(document, 'fonts', {
      value: fonts,
      configurable: true,
    });
    const sent: string[] = [];
    win.ReactNativeWebView = {
      postMessage: (m: string) => sent.push(JSON.parse(m).type),
    };
    new Function(SHEET_LAYOUT_JS)();
    return { sent, layout: win.__SONG_LAYOUT__! };
  }

  it('con `loaded`, la hoja se enseña nada más acabar de maquetar', () => {
    const { sent, layout } = mount();
    jest.advanceTimersByTime(40);
    expect(sent).not.toContain('sheet-ready');
    layout.loaded!();
    jest.advanceTimersByTime(1);
    expect(sent).toContain('sheet-ready');
    expect(document.body.classList.contains('veil')).toBe(false);
  });

  it('sin `loaded` (MCM App, vista previa), como siempre: un rato quieta', () => {
    const { sent } = mount();
    jest.advanceTimersByTime(40);
    expect(sent).not.toContain('sheet-ready');
    jest.advanceTimersByTime(250);
    expect(sent).toContain('sheet-ready');
  });

  it('una letra que llega tarde maqueta otra vez; `fonts.ready` no', () => {
    const fonts: Fonts = {
      addEventListener: jest.fn(),
      ready: { then: jest.fn() },
    };
    mount(fonts);
    expect(fonts.addEventListener).toHaveBeenCalledWith(
      'loadingdone',
      expect.any(Function),
    );
    expect(fonts.ready.then).not.toHaveBeenCalled();
  });
});
