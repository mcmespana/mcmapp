/**
 * Ciclo de vida del `BottomSheet` compartido — lo usan casi 50 hojas, así que
 * cuando se rompe se rompen todas a la vez.
 *
 * Desde la 2.7.0 es la hoja nativa (heroui-native 1.1 → TrueSheet), que se
 * maneja por ref. Aquí se comprueba la traducción de `visible`/`onClose` a
 * `present()`/`dismiss()`, con los mismos fallos reales de la hoja antigua en
 * mente (2026-08-09 y la primera build de Expo 58):
 *
 *  1. Que la hoja se presente en cuanto `visible` pasa a true.
 *  2. Que `onCloseComplete` llegue SIEMPRE, una sola vez —aunque el sistema
 *     no avise del fin del cierre—, porque de él cuelga la acción diferida
 *     del menú "..." del cantoral ("cierra la hoja y abre otra cosa").
 *  3. Que `onClose` se llame cuando la cierra el USUARIO (arrastrar, tocar
 *     fuera) y no cuando la cierra la propia pantalla.
 *
 * Usa el mock oficial de TrueSheet (`jest.setup.js`): `present`/`dismiss` son
 * `jest.fn` y el contenido se pinta tal cual.
 */
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HeroUINativeProvider } from 'heroui-native';
import { ReanimatedTrueSheet } from '@lodev09/react-native-true-sheet/reanimated';

import BottomSheet, {
  CLOSE_FALLBACK_MS,
  SheetScrollView,
  sheetDetentsFor,
} from '@/components/BottomSheet';
import { sheetMaxWidth } from '@/constants/breakpoints';
import { PRESENT_RETRY_MS } from '@/utils/presentWithRetry';

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

type Props = React.ComponentProps<typeof BottomSheet>;

function Wrap({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <HeroUINativeProvider>{children}</HeroUINativeProvider>
    </SafeAreaProvider>
  );
}

function renderSheet(props: Partial<Props>) {
  let merged = {
    visible: false,
    onClose: () => {},
    children: <Text>contenido</Text>,
    ...props,
  } as Props;
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <Wrap>
        <BottomSheet {...merged} />
      </Wrap>,
    );
  });
  const update = (next: Partial<Props>) => {
    merged = { ...merged, ...next };
    act(() => {
      tree.update(
        <Wrap>
          <BottomSheet {...merged} />
        </Wrap>,
      );
    });
  };
  const native = () => tree.root.findByType(ReanimatedTrueSheet);
  const sheet = () =>
    native().instance as unknown as {
      present: jest.Mock;
      dismiss: jest.Mock;
    };
  const hasContent = () =>
    tree.root.findAllByType(Text).some((t) => t.props.children === 'contenido');
  return { tree, update, native, sheet, hasContent };
}

/** Deja correr las promesas resueltas (`dismiss().then(...)`). */
const flush = () =>
  act(async () => {
    await Promise.resolve();
  });

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
});

describe('BottomSheet', () => {
  it('si nace cerrada, ni se presenta ni monta el contenido', () => {
    const { sheet, hasContent } = renderSheet({ visible: false });
    expect(sheet().present).not.toHaveBeenCalled();
    expect(hasContent()).toBe(false);
  });

  it('se presenta en cuanto `visible` pasa a true, con el contenido ya montado', () => {
    const { update, sheet, hasContent } = renderSheet({ visible: false });
    update({ visible: true });
    expect(sheet().present).toHaveBeenCalledTimes(1);
    expect(hasContent()).toBe(true);
  });

  it('nace abierta si se monta con `visible`', () => {
    const { sheet } = renderSheet({ visible: true });
    expect(sheet().present).toHaveBeenCalledTimes(1);
  });

  it('al cerrarla la pantalla: `dismiss()`, `onCloseComplete` una vez y SIN `onClose`', async () => {
    const onClose = jest.fn();
    const onCloseComplete = jest.fn();
    const { update, sheet, native, hasContent } = renderSheet({
      visible: true,
      onClose,
      onCloseComplete,
    });

    update({ visible: false });
    expect(sheet().dismiss).toHaveBeenCalledTimes(1);
    // Mientras se va, el contenido sigue ahí (no desaparece de golpe).
    expect(hasContent()).toBe(true);

    await flush();
    // El aviso del sistema llega además de la promesa: no repite.
    act(() => native().props.onDidDismiss?.({} as never));
    act(() => {
      jest.advanceTimersByTime(CLOSE_FALLBACK_MS * 2);
    });

    expect(onCloseComplete).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(hasContent()).toBe(false);
  });

  it('cierra del todo aunque el sistema no avise nunca del fin del cierre', () => {
    // La primera build de Expo 58 perdía el aviso de fin de cierre y lo de
    // después (abrir el panel secreto tras «Reportar fallitos») no pasaba.
    const onCloseComplete = jest.fn();
    const { update, sheet } = renderSheet({ visible: true, onCloseComplete });
    sheet().dismiss.mockImplementation(() => new Promise(() => {}));

    update({ visible: false });
    expect(onCloseComplete).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(CLOSE_FALLBACK_MS);
    });
    expect(onCloseComplete).toHaveBeenCalledTimes(1);
  });

  it('si la cierra el usuario (arrastre, tocar fuera), avisa con `onClose` y `onCloseComplete`', () => {
    const onClose = jest.fn();
    const onCloseComplete = jest.fn();
    const { native } = renderSheet({ visible: true, onClose, onCloseComplete });

    act(() => native().props.onDidDismiss?.({} as never));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onCloseComplete).toHaveBeenCalledTimes(1);
  });

  it('no dispara `onCloseComplete` si nunca llegó a abrirse', () => {
    const onCloseComplete = jest.fn();
    const { native } = renderSheet({ visible: false, onCloseComplete });
    act(() => native().props.onDidDismiss?.({} as never));
    act(() => {
      jest.advanceTimersByTime(CLOSE_FALLBACK_MS * 2);
    });
    expect(onCloseComplete).not.toHaveBeenCalled();
  });

  it('abrir de nuevo tras cerrar la vuelve a presentar', async () => {
    const { update, sheet } = renderSheet({ visible: true });
    update({ visible: false });
    await flush();
    update({ visible: true });
    expect(sheet().present).toHaveBeenCalledTimes(2);
  });

  it('si la piden otra vez mientras se iba, se vuelve a abrir al acabar', async () => {
    const { update, sheet } = renderSheet({ visible: true });
    update({ visible: false });
    update({ visible: true });
    await flush();
    expect(sheet().present).toHaveBeenCalledTimes(2);
  });

  describe('si iOS no la puede presentar (MCMAPP-48)', () => {
    const noVC = () =>
      Promise.reject(new Error('No presenting view controller found'));

    it('reintenta una vez y, si entonces sale, no avisa de nada', async () => {
      const onClose = jest.fn();
      const { update, sheet } = renderSheet({ visible: false, onClose });
      sheet().present.mockImplementationOnce(noVC);
      update({ visible: true });
      await flush();
      act(() => {
        jest.advanceTimersByTime(PRESENT_RETRY_MS);
      });
      await flush();
      expect(sheet().present).toHaveBeenCalledTimes(2);
      expect(onClose).not.toHaveBeenCalled();
    });

    it('si falla las dos veces, la da por cerrada con `onClose`', async () => {
      const onClose = jest.fn();
      const { update, sheet } = renderSheet({ visible: false, onClose });
      sheet().present.mockImplementation(noVC);
      update({ visible: true });
      await flush();
      act(() => {
        jest.advanceTimersByTime(PRESENT_RETRY_MS);
      });
      await flush();
      await flush();
      expect(sheet().present).toHaveBeenCalledTimes(2);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('si la cierran antes del reintento, ni reintenta ni la cierra', async () => {
      const onCloseComplete = jest.fn();
      const { update, sheet } = renderSheet({
        visible: false,
        onCloseComplete,
      });
      sheet().present.mockImplementationOnce(noVC);
      update({ visible: true });
      await flush();
      update({ visible: false });
      act(() => {
        jest.advanceTimersByTime(PRESENT_RETRY_MS + CLOSE_FALLBACK_MS);
      });
      expect(sheet().present).toHaveBeenCalledTimes(1);
      expect(sheet().dismiss).not.toHaveBeenCalled();
      expect(onCloseComplete).not.toHaveBeenCalled();
      // Y se puede volver a abrir.
      update({ visible: true });
      expect(sheet().present).toHaveBeenCalledTimes(2);
    });
  });

  it('pasa el `SheetScrollView` del contenido como `scrollableRef`', () => {
    const { native } = renderSheet({
      visible: true,
      children: <SheetScrollView testID="lista" />,
    });
    const ref = native().props.scrollableRef as React.RefObject<unknown>;
    expect(ref.current).not.toBeNull();
  });

  it('en pantalla ancha no pasa de `sheetMaxWidth` (design.md)', () => {
    const { native } = renderSheet({ visible: true });
    expect(native().props.maxContentWidth).toBe(sheetMaxWidth);
  });

  it('`safeAreaBottom={false}` deja el inset inferior a la propia hoja', () => {
    const { native } = renderSheet({ visible: true, safeAreaBottom: false });
    expect(native().props.insetAdjustment).toBe('never');
  });
});

describe('sheetDetentsFor', () => {
  it('sin altura fija, a la medida del contenido', () => {
    expect(sheetDetentsFor(undefined, 844)).toEqual(['auto']);
  });

  it('con altura fija, esa fracción del alto disponible', () => {
    expect(sheetDetentsFor(422, 844)).toEqual([0.5]);
  });

  it('nunca más que la pantalla entera', () => {
    expect(sheetDetentsFor(2000, 844)).toEqual([1]);
  });
});
