/**
 * Pantallas de Contigo: que montan, y los comportamientos del pulido de octubre
 * que no se ven en la lógica pura (el botón del examen apagado con todo en
 * blanco, el aviso de «este día ya tiene examen», el guardado de oración sin
 * tiempo y los controles de selección que se anuncian como tales).
 *
 * Se montan dentro de `AppProviders`, la torre real, igual que
 * `screenSmoke.test.tsx` (ver su cabecera para el porqué).
 */
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import AsyncStorage from '@react-native-async-storage/async-storage';

import AppProviders from '@/components/AppProviders';
import { localISO } from '@/utils/localDate';
import {
  DAY_COMPLETE_KEY,
  resetDayCompleteSession,
} from '@/utils/contigoDayComplete';
import { ContigoHabitsProvider } from '@/contexts/ContigoHabitsContext';
import { __resetMockDb, __setMockSnapshot } from '@/__mocks__/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import IndexScreen from '@/app/(tabs)/contigo/index';
import OracionScreen from '@/app/(tabs)/contigo/oracion';
import RevisionScreen from '@/app/(tabs)/contigo/revision';
import BookmarksScreen from '@/app/(tabs)/contigo/bookmarks';
import ResumenScreen from '@/app/(tabs)/contigo/resumen';
import EvangelioScreen from '@/app/(tabs)/contigo/evangelio';
import TimerResult from '@/components/contigo/prayer-timer/TimerResult';

jest.mock('@expo/vector-icons', () => {
  const Local = jest.requireActual<typeof React>('react');
  const stub = (name: string) => {
    const C = (props: Record<string, unknown>) =>
      Local.createElement(name, props);
    C.displayName = name;
    return C;
  };
  return {
    MaterialIcons: stub('MaterialIcons'),
    Ionicons: stub('Ionicons'),
    MaterialCommunityIcons: stub('MaterialCommunityIcons'),
    FontAwesome: stub('FontAwesome'),
    Feather: stub('Feather'),
  };
});
jest.mock('@expo/vector-icons/MaterialIcons', () => {
  const Local = jest.requireActual<typeof React>('react');
  const C = (props: Record<string, unknown>) =>
    Local.createElement('MaterialIcons', props);
  C.displayName = 'MaterialIcons';
  return { __esModule: true, default: C };
});

jest.mock('expo-router', () => {
  const Local = jest.requireActual<typeof React>('react');
  return {
    router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
    useLocalSearchParams: () => ({}),
    usePathname: () => '/',
    useGlobalSearchParams: () => ({}),
    useRootNavigationState: () => ({ key: 'root' }),
    useSegments: () => [],
    useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
    useFocusEffect: (cb: () => void) => Local.useEffect(cb, [cb]),
    // `Stack.Toolbar` (los botones nativos del header en iOS): en el test no
    // pinta nada, pero la pantalla de Contigo lo monta.
    Stack: {
      Screen: () => null,
      Toolbar: Object.assign(() => null, {
        View: () => null,
        Button: () => null,
        Spacer: () => null,
      }),
    },
    Link: ({ children }: { children?: React.ReactNode }) => children ?? null,
  };
});

jest.mock('expo-router/react-navigation', () => {
  const Local = jest.requireActual<typeof React>('react');
  return {
    useRoute: () => ({ key: 'test', name: 'test', params: {} }),
    useHeaderHeight: () => 96,
    useNavigation: () => ({
      navigate: jest.fn(),
      setOptions: jest.fn(),
      goBack: jest.fn(),
      addListener: jest.fn(() => jest.fn()),
      canGoBack: () => false,
    }),
    useFocusEffect: (cb: () => void) => Local.useEffect(cb, [cb]),
    useIsFocused: () => true,
  };
});

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const SIN_FALSEAR = ['nextTick', 'setImmediate', 'queueMicrotask'] as const;

const trees: ReactTestRenderer[] = [];

afterEach(() => {
  act(() => {
    trees.splice(0).forEach((t) => t.unmount());
  });
  jest.clearAllMocks();
});

beforeEach(async () => {
  // «Sin sesión», respondido: la portada de Contigo espera a saber si hay
  // sesión antes de pintarse (por el aviso de iniciar sesión), y el mock por
  // defecto no responde nunca.
  (onAuthStateChanged as jest.Mock).mockImplementation(
    (_auth: unknown, cb: (u: null) => void) => {
      cb(null);
      return jest.fn();
    },
  );
  resetDayCompleteSession();
  await AsyncStorage.clear();
  __resetMockDb();
  __setMockSnapshot(null);
});

async function montar(Screen: React.ComponentType) {
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(
      // Como en `app/_layout.tsx`: la rueda de emociones usa gestos.
      <GestureHandlerRootView>
        <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
          <AppProviders>
            {/* Lo monta el `_layout` de Contigo, no `AppProviders`. */}
            <ContigoHabitsProvider>
              <Screen />
            </ContigoHabitsProvider>
          </AppProviders>
        </SafeAreaProvider>
      </GestureHandlerRootView>,
    );
  });
  trees.push(tree);
  return tree;
}

/** Textos que pinta el árbol, para comprobar copys sin atarse a la estructura. */
function textos(tree: ReactTestRenderer): string {
  const out: string[] = [];
  const walk = (node: unknown) => {
    if (typeof node === 'string') out.push(node);
    else if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') {
      walk((node as { children?: unknown }).children);
    }
  };
  walk(tree.toJSON());
  return out.join(' ');
}

describe('Contigo: las pantallas montan', () => {
  it.each([
    ['Inicio', IndexScreen],
    ['Oración', OracionScreen],
    ['Examen del día', RevisionScreen],
    ['Guardados', BookmarksScreen],
    ['Evangelio', EvangelioScreen],
  ] as [string, React.ComponentType][])('%s', async (_nombre, Screen) => {
    const tree = await montar(Screen);
    expect(tree.toJSON()).not.toBeNull();
  });
});

describe('Oración', () => {
  it('sin tiempo elegido avisa junto a la acción y apaga el botón', async () => {
    const tree = await montar(OracionScreen);
    expect(textos(tree)).toContain('Elige cuánto tiempo has rezado');
    const guardar = tree.root.findAll(
      (n) =>
        n.props.accessibilityRole === 'button' &&
        n.props.accessibilityState?.disabled === true,
    );
    expect(guardar.length).toBeGreaterThan(0);
  });

  it('las seis duraciones son opciones de un grupo y la rueda de emociones se abre desde un botón', async () => {
    const tree = await montar(OracionScreen);
    const opciones = tree.root.findAll(
      (n) => n.props.accessibilityRole === 'radio',
    );
    // TouchableOpacity pinta varios nodos por componente: se cuentan por etiqueta.
    const etiquetas = new Set(opciones.map((n) => n.props.accessibilityLabel));
    expect(etiquetas.size).toBe(6);
    expect(etiquetas.has('< 2 min')).toBe(true);
    const grupos = tree.root.findAll(
      (n) => n.props.accessibilityRole === 'radiogroup',
    );
    expect(grupos.length).toBeGreaterThan(0);
    const rueda = tree.root.findAll(
      (n) =>
        n.props.accessibilityRole === 'button' &&
        n.props.accessibilityLabel === 'Elegir en la rueda de emociones',
    );
    expect(rueda.length).toBeGreaterThan(0);
    expect(textos(tree)).toContain('¿QUÉ TE LLEVAS DE TU ORACIÓN?');
  });

  it('la rueda se abre a pantalla completa: se busca, se afina, se añade otra y la primera es la principal', async () => {
    const tree = await montar(OracionScreen);
    const pulsar = async (label: string) => {
      const [n] = tree.root.findAll(
        (x) =>
          x.props.accessibilityLabel === label &&
          typeof x.props.onPress === 'function',
      );
      expect(n).toBeDefined();
      await act(async () => {
        n.props.onPress();
      });
    };
    await pulsar('Elegir en la rueda de emociones');
    expect(textos(tree)).toContain('¿Qué te llevas de tu oración?');
    // El buscador encuentra en las tres capas y abre la hoja para afinar.
    const [buscar] = tree.root.findAll(
      (x) =>
        x.props.accessibilityLabel === 'Buscar una emoción' &&
        typeof x.props.onChangeText === 'function',
    );
    await act(async () => {
      buscar.props.onChangeText('agrade');
    });
    await pulsar('Agradecimiento, en Calma · Agradecimiento');
    await pulsar('Bendecido/a');
    await pulsar('Me siento así');
    expect(textos(tree)).toContain('Hoy, en tu oración, te llevas');
    expect(textos(tree)).toContain('Bendecido/a');
    // Otra más: la familia entera, desde la rueda.
    await pulsar('Añadir otra emoción');
    await pulsar('Me quedo con «Calma»');
    expect(textos(tree)).toContain('La primera es la principal');
    await pulsar('Calma. Toca para que sea la principal');
    expect(
      tree.root.findAll(
        (x) => x.props.accessibilityLabel === 'Calma, la principal',
      ).length,
    ).toBeGreaterThan(0);
    // Al cerrar, el resumen de la pantalla dice lo elegido.
    await pulsar('Listo');
    expect(
      tree.root.findAll(
        (x) =>
          x.props.accessibilityLabel ===
          'Te llevas Calma, Bendecido/a. Cambiar en la rueda',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('el paso a paso de «Personalizado» arranca en la última duración y avanza de cinco en cinco', async () => {
    await AsyncStorage.setItem(
      '@contigo_habits',
      JSON.stringify({
        '2026-09-01': {
          date: '2026-09-01',
          readingDone: false,
          prayerDone: true,
          prayerDurationMinutes: 20,
          timestamp: 1,
        },
      }),
    );
    const tree = await montar(OracionScreen);
    const personalizado = tree.root.find(
      (n) =>
        n.props.accessibilityRole === 'radio' &&
        n.props.accessibilityLabel === 'Personalizado' &&
        typeof n.props.onPress === 'function',
    );
    await act(async () => {
      personalizado.props.onPress();
    });
    expect(textos(tree)).toContain('20');
    const mas = tree.root.find(
      (n) =>
        n.props.accessibilityLabel === 'Cinco minutos más' &&
        typeof n.props.onPress === 'function',
    );
    await act(async () => {
      mas.props.onPress();
    });
    expect(textos(tree)).toContain('25');
    const menos = tree.root.find(
      (n) =>
        n.props.accessibilityLabel === 'Cinco minutos menos' &&
        typeof n.props.onPress === 'function',
    );
    await act(async () => {
      menos.props.onPress();
      menos.props.onPress();
    });
    expect(textos(tree)).toContain('15');
  });
});

describe('Final del temporizador', () => {
  it('pregunta qué te llevas con la rueda y guarda cada cambio', async () => {
    const onFeelings = jest.fn();
    const Pantalla = () => (
      <TimerResult
        result={{
          date: '2026-12-16',
          minutes: 10,
          totalToday: 10,
          completed: true,
        }}
        streak={1}
        topInset={0}
        bottomInset={0}
        initialFeelings={['pena']}
        onFeelings={onFeelings}
        onDone={jest.fn()}
        onAgain={jest.fn()}
      />
    );
    const tree = await montar(Pantalla);
    expect(textos(tree)).toContain('¿Qué te llevas de tu oración?');
    const pulsar = async (label: string) => {
      const [n] = tree.root.findAll(
        (x) =>
          x.props.accessibilityLabel === label &&
          typeof x.props.onPress === 'function',
      );
      expect(n).toBeDefined();
      await act(async () => {
        n.props.onPress();
      });
    };
    // Con algo ya elegido ese día, la rueda se abre en «Hoy te llevas…» y,
    // al añadir otra, arranca en su familia (Pena → Tristeza).
    await pulsar('Te llevas Pena. Cambiar en la rueda');
    await pulsar('Añadir otra emoción');
    await pulsar('Me quedo con «Tristeza»');
    expect(onFeelings).toHaveBeenLastCalledWith(['pena', 'sadness']);
  });
});

describe('Examen del día', () => {
  it('con todo en blanco, el botón de guardar queda apagado y dice por qué', async () => {
    const tree = await montar(RevisionScreen);
    // Paso 1 → paso 2 (último): «Continuar».
    const continuar = tree.root.find(
      (n) =>
        n.props.accessibilityRole === 'button' &&
        n.props.accessibilityLabel === 'Continuar',
    );
    await act(async () => {
      continuar.props.onPress();
    });
    expect(textos(tree)).toContain('Escribe al menos una cosa para guardar');
    const guardar = tree.root.find(
      (n) =>
        n.props.accessibilityRole === 'button' &&
        n.props.accessibilityLabel === 'Guardar revisión',
    );
    expect(guardar.props.accessibilityState.disabled).toBe(true);
  });

  it('el conmutador Lista / Texto libre es el SegmentedControl compartido', async () => {
    const tree = await montar(RevisionScreen);
    const tabs = tree.root.findAll((n) => n.props.accessibilityRole === 'tab');
    const labels = new Set(tabs.map((n) => n.props.accessibilityLabel));
    expect(labels).toEqual(new Set(['Lista', 'Texto libre']));
  });

  it('si el día ya tiene examen lo dice y el último botón pasa a «Actualizar»', async () => {
    const hoy = localISO();
    await AsyncStorage.setItem(
      '@contigo_habits',
      JSON.stringify({
        [hoy]: {
          date: hoy,
          readingDone: false,
          prayerDone: false,
          revisionDone: true,
          timestamp: 1,
        },
      }),
    );
    const tree = await montar(RevisionScreen);
    expect(textos(tree)).toContain('Ya hiciste el examen de este día');
    const continuar = tree.root.find(
      (n) =>
        n.props.accessibilityRole === 'button' &&
        n.props.accessibilityLabel === 'Continuar',
    );
    await act(async () => {
      continuar.props.onPress();
    });
    expect(
      tree.root.findAll(
        (n) => n.props.accessibilityLabel === 'Actualizar revisión',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('después de agradecer se elige: revisar, pedir perdón o las dos', async () => {
    const tree = await montar(RevisionScreen);
    const continuar = tree.root.find(
      (n) =>
        n.props.accessibilityRole === 'button' &&
        n.props.accessibilityLabel === 'Continuar',
    );
    await act(async () => {
      continuar.props.onPress();
    });
    const tabs = tree.root.findAll((n) => n.props.accessibilityRole === 'tab');
    const labels = new Set(tabs.map((n) => n.props.accessibilityLabel));
    expect(labels).toEqual(new Set(['Revisar', 'Pedir perdón', 'Las dos']));
    const perdon = tabs.find(
      (n) => n.props.accessibilityLabel === 'Pedir perdón',
    )!;
    await act(async () => {
      perdon.props.onPress();
    });
    expect(textos(tree)).toContain('Pide perdón');
    expect(textos(tree)).not.toContain('no han ido tan bien');
  });

  it('tras guardar, si pasas a otro día no te saca de la pantalla', async () => {
    const back = jest.fn();
    const router = jest
      .spyOn(jest.requireMock('expo-router'), 'useRouter')
      .mockReturnValue({ push: jest.fn(), replace: jest.fn(), back });
    jest.useFakeTimers({ doNotFake: [...SIN_FALSEAR] });
    try {
      const tree = await montar(RevisionScreen);
      const pulsar = (label: string) =>
        act(async () => {
          tree.root
            .findAll(
              (n) =>
                n.props.accessibilityLabel === label &&
                typeof n.props.onPress === 'function',
            )[0]
            .props.onPress();
        });
      await act(async () => {
        tree.root
          .findAll((n) => typeof n.props.onChangeText === 'function')[0]
          .props.onChangeText('la familia');
      });
      await pulsar('Continuar');
      await pulsar('Guardar revisión');
      // El navegador de días va en la cabecera nativa (`headerTitle`).
      const [pantalla] = tree.root.findAll(
        (n) => typeof n.props.options?.headerTitle === 'function',
      );
      await act(async () => {
        pantalla.props.options.headerTitle().props.onChange('2026-12-01');
      });
      await act(async () => {
        jest.advanceTimersByTime(3000);
      });
      expect(back).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
      router.mockRestore();
    }
  });

  it('sin examen guardado no hay aviso', async () => {
    const tree = await montar(RevisionScreen);
    expect(textos(tree)).not.toContain('Ya hiciste el examen');
  });
});

describe('Inicio', () => {
  const hoy = localISO();
  const sembrar = (hechos: {
    readingDone: boolean;
    prayerDone: boolean;
    revisionDone: boolean;
  }) =>
    AsyncStorage.setItem(
      '@contigo_habits',
      JSON.stringify({ [hoy]: { date: hoy, timestamp: 1, ...hechos } }),
    );

  it('las tarjetas de hábito dicen qué son y si están hechas', async () => {
    await sembrar({
      readingDone: true,
      prayerDone: false,
      revisionDone: false,
    });
    const tree = await montar(IndexScreen);
    const etiquetas = new Set(
      tree.root
        .findAll(
          (n) =>
            n.props.accessibilityRole === 'button' &&
            typeof n.props.accessibilityLabel === 'string',
        )
        .map((n) => n.props.accessibilityLabel as string),
    );
    expect(etiquetas.has('Evangelio, hecho hoy')).toBe(true);
    expect(etiquetas.has('Oración, pendiente')).toBe(true);
    expect(etiquetas.has('Revisión, pendiente')).toBe(true);
  });

  it('con los tres hábitos hechos celebra UNA vez al día y sin emoji en el copy', async () => {
    await sembrar({ readingDone: true, prayerDone: true, revisionDone: true });
    const tree = await montar(IndexScreen);
    expect(textos(tree)).toContain('✨');
    expect(textos(tree)).toContain('Día completo');
    expect(textos(tree)).not.toContain('🎉');
    expect(await AsyncStorage.getItem(DAY_COMPLETE_KEY)).toBe(hoy);

    // Volver a la home el mismo día no repite el momento.
    act(() => tree.unmount());
    trees.splice(0);
    const otra = await montar(IndexScreen);
    expect(textos(otra)).not.toContain('✨');
  });

  it('con dos hábitos no celebra', async () => {
    await sembrar({ readingDone: true, prayerDone: true, revisionDone: false });
    const tree = await montar(IndexScreen);
    expect(textos(tree)).not.toContain('✨');
    expect(await AsyncStorage.getItem(DAY_COMPLETE_KEY)).toBeNull();
  });
});

describe('Tu año', () => {
  afterEach(() => jest.useRealTimers());

  it('en enero, quien empezó este año puede pasar del año anterior (vacío) al suyo', async () => {
    jest.useFakeTimers({
      now: new Date(2027, 0, 5, 10),
      doNotFake: [...SIN_FALSEAR],
    });
    await AsyncStorage.setItem(
      '@contigo_habits',
      JSON.stringify({
        '2027-01-04': {
          date: '2027-01-04',
          readingDone: true,
          prayerDone: false,
          timestamp: 1,
        },
      }),
    );
    const tree = await montar(ResumenScreen);
    expect(textos(tree)).toContain('2026');
    const [flecha] = tree.root.findAll(
      (n) =>
        n.props.accessibilityLabel === 'Año siguiente' &&
        typeof n.props.onPress === 'function',
    );
    expect(flecha.props.accessibilityState.disabled).toBe(false);
    await act(async () => {
      flecha.props.onPress();
    });
    expect(textos(tree)).toContain('2027');
    expect(textos(tree)).toContain('días contigo');
  });
});
