/** Las imágenes de un evento a pantalla completa: cuáles son, por cuál se abre y cómo se pasan con las flechas. */
/* eslint-disable react/display-name, @typescript-eslint/no-require-imports, import/first */
import React from 'react';
import { FlatList } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { HeroUINativeProvider } from 'heroui-native';

jest.mock('@expo/vector-icons/MaterialIcons', () => () => null);
jest.mock('expo-image', () => ({ Image: () => null }));

import ImageViewer from '@/components/comunica/actividades/ImageViewer';
import { eventImages } from '@/utils/comunica/eventImages';

const METRICS = {
  frame: { x: 0, y: 0, width: 375, height: 812 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const A = { url: 'https://x.test/a.jpg' };
const B = { url: 'https://x.test/b.jpg' };
const C = { documentId: 'c' };

describe('eventImages', () => {
  it('cartel, cuerpo y galería, en orden y sin repetir', () => {
    const list = eventImages({
      name: 'Convivencia',
      cover: A,
      body: [
        { type: 'divider' },
        { type: 'image', src: B, alt: 'Grupo' },
        { type: 'gallery', images: [A, C] },
      ],
      gallery: [C, B],
    });
    expect(list.map((i) => i.ref)).toEqual([A, B, C]);
    expect(list.map((i) => i.label)).toEqual([
      'Cartel de Convivencia',
      'Grupo',
      'Foto de la actividad',
    ]);
  });

  it('sin cuerpo, la galería no se ve en la ficha y tampoco aquí', () => {
    expect(
      eventImages({ name: 'X', cover: A, body: [], gallery: [B] }),
    ).toHaveLength(1);
  });
});

describe('ImageViewer', () => {
  const images = ['a', 'b', 'c'].map((key) => ({
    key,
    label: key,
    source: { uri: `https://x.test/${key}.jpg` },
  }));
  let tree: ReactTestRenderer;
  const open = (list: typeof images, openKey: string | null) =>
    act(async () => {
      tree = create(
        <GestureHandlerRootView>
          <SafeAreaProvider initialMetrics={METRICS}>
            <HeroUINativeProvider>
              <ImageViewer
                images={list}
                openKey={openKey}
                onClose={jest.fn()}
              />
            </HeroUINativeProvider>
          </SafeAreaProvider>
        </GestureHandlerRootView>,
      );
    });
  const byLabel = (label: string) =>
    tree.root.findAll((n) => n.props.accessibilityLabel === label);
  const press = (label: string) =>
    act(async () => {
      byLabel(label)
        .find((n) => typeof n.props.onPress === 'function')!
        .props.onPress();
    });
  const scrollTo = (page: number) => {
    const l = tree.root.findByType(FlatList);
    const width = l.props.getItemLayout(null, 0).length;
    return act(async () => {
      l.props.onScroll({ nativeEvent: { contentOffset: { x: page * width } } });
    });
  };
  afterEach(() => act(async () => tree.unmount()));

  it('se abre por la imagen tocada y en los extremos falta la flecha que no lleva a nada', async () => {
    await open(images, 'b');
    expect(tree.root.findByType(FlatList).props.initialScrollIndex).toBe(1);
    expect(byLabel('Imagen 2 de 3').length).toBeGreaterThan(0);
    expect(byLabel('Imagen anterior').length).toBeGreaterThan(0);
    await scrollTo(2);
    expect(byLabel('Imagen 3 de 3').length).toBeGreaterThan(0);
    expect(byLabel('Imagen siguiente')).toHaveLength(0);
  });

  it('dos toques seguidos en la flecha avanzan dos', async () => {
    await open(images, 'a');
    const spy = jest
      .spyOn(tree.root.findByType(FlatList).instance, 'scrollToIndex')
      .mockImplementation(() => undefined);
    await press('Imagen siguiente');
    await press('Imagen siguiente');
    expect(spy.mock.calls.map(([a]) => (a as { index: number }).index)).toEqual(
      [1, 2],
    );
  });

  it('con una sola imagen no hay flechas ni contador', async () => {
    await open(images.slice(0, 1), 'a');
    expect(byLabel('Imagen siguiente')).toHaveLength(0);
    expect(byLabel('Imagen 1 de 1')).toHaveLength(0);
  });
});
