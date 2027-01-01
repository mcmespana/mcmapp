/**
 * «Letra y vista»: a la vista solo lo esencial; lo demás, en «Más ajustes»
 * (usuario, 1/1/2027). Mismo test en MCM App y en MCM Cantoral.
 */
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import SongFontBottomSheet, {
  type SheetViewOptions,
} from '@/components/SongFontBottomSheet';
import { DEFAULT_FONT_SIZE_EM, SONG_FONTS } from '@/constants/songFonts';

jest.mock('heroui-native', () => {
  function PressableFeedback({ children }: { children: React.ReactNode }) {
    return children;
  }
  PressableFeedback.Highlight = function Highlight() {
    return null;
  };
  return { PressableFeedback };
});
jest.mock('@/components/BottomSheet', () => {
  const Pass = ({ children }: { children: React.ReactNode }) => children;
  return { __esModule: true, default: Pass, SheetScrollView: Pass };
});

const baseView: SheetViewOptions = {
  hasChorus: true,
  hasVerseNumbers: true,
  chorusStyle: 'negrita',
  chorusLabel: true,
  verseNumbers: true,
  airy: false,
  songMap: { available: false, on: false },
  onChange: () => {},
};

function render(view: Partial<SheetViewOptions> = {}, size?: number) {
  const onSetFontSize = jest.fn();
  const onSetFontFamily = jest.fn();
  const onToggleChords = jest.fn();
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <SongFontBottomSheet
          visible
          onClose={() => {}}
          availableFonts={[...SONG_FONTS]}
          currentFontSize={size ?? DEFAULT_FONT_SIZE_EM}
          currentFontFamily={SONG_FONTS[0].cssValue}
          onSetFontSize={onSetFontSize}
          onSetFontFamily={onSetFontFamily}
          chordsVisible
          onToggleChords={onToggleChords}
          view={{ ...baseView, ...view }}
        />
      </SafeAreaProvider>,
    );
  });
  const find = (label: string) =>
    tree.root.findAll((n) => n.props.accessibilityLabel === label);
  const press = (label: string) =>
    act(() => {
      find(label)
        .find((n) => n.props.onPress)!
        .props.onPress();
    });
  return {
    tree,
    find,
    press,
    onSetFontSize,
    onSetFontFamily,
    onToggleChords,
  };
}

it('de entrada solo salen el tamaño y los acordes; lo demás, al abrir «Más ajustes»', () => {
  const { find, press } = render();
  expect(find('Letra más grande').length).toBeGreaterThan(0);
  expect(find('Estribillo: Raya')).toHaveLength(0);
  expect(find('Números de estrofa')).toHaveLength(0);
  press('Más ajustes');
  expect(find('Estribillo: Raya').length).toBeGreaterThan(0);
  expect(find('Números de estrofa').length).toBeGreaterThan(0);
  // La canción no tiene mapa: no se ofrece.
  expect(find('Mapa de la canción')).toHaveLength(0);
});

it('los acordes se quitan desde aquí, sin abrir «Más ajustes»', () => {
  const { find, onToggleChords } = render();
  const sw = find('Acordes').find((n) => n.props.onValueChange)!;
  expect(sw.props.value).toBe(true);
  act(() => sw.props.onValueChange(false));
  expect(onToggleChords).toHaveBeenCalledTimes(1);
});

it('pantalla y columnas solo salen si la app las pasa', () => {
  expect(render().find('Pantalla: Sol')).toHaveLength(0);
  const sun = {
    id: 'sun',
    name: 'Sol',
    bg: 'a',
    text: 'b',
    chord: 'c',
  } as const;
  const onChange = jest.fn();
  const { find, press } = render({
    sheetTheme: { value: 'auto', options: [sun] },
    columns: 0,
    onChange,
  });
  press('Pantalla: Sol');
  expect(onChange).toHaveBeenCalledWith({ sheetTheme: 'sun' });
  expect(find('Columnas').length).toBeGreaterThan(0);
});

it('tocar el porcentaje vuelve al tamaño original', () => {
  const { press, onSetFontSize } = render({}, DEFAULT_FONT_SIZE_EM * 2);
  press('Tamaño de letra al 200 por ciento');
  expect(onSetFontSize).toHaveBeenCalledWith(DEFAULT_FONT_SIZE_EM);
});

it('«Dejarlo como venía» devuelve fuente y vista a lo de serie', () => {
  const onChange = jest.fn();
  const { tree, press, onSetFontFamily } = render({ airy: true, onChange });
  press('Más ajustes');
  const text = tree.root.findAll(
    (n) => n.props.children === 'Dejarlo como venía',
  )[0];
  let node: typeof text | null = text;
  while (node && !node.props.onPress) node = node.parent;
  act(() => node!.props.onPress());
  expect(onSetFontFamily).toHaveBeenCalledWith(SONG_FONTS[0].cssValue);
  expect(onChange).toHaveBeenCalledWith({
    chorusStyle: 'negrita',
    chorusLabel: true,
    verseNumbers: true,
    airy: false,
    songMap: false,
  });
});
