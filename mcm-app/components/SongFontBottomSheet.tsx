/**
 * La hoja «Letra y vista» de una canción: la MISMA en MCM Cantoral y en MCM
 * App (zona espejo: este fichero es idéntico en los dos repos). Los colores y
 * el aspecto de cada app salen de sus piezas (`sheetKit`, `SegmentedControl`),
 * no de aquí; lo que solo tiene una app llega por `view` y, si no llega, no
 * sale.
 *
 * A la vista, lo que se toca cantando: el tamaño, los acordes y, en el
 * Cantoral, la pantalla y las columnas. Lo que se elige una vez o nunca (fuente,
 * estribillo, números, aire, mapa) va plegado en «Más ajustes» (usuario,
 * 1/1/2027: casi todo el mundo se queda con lo de serie).
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import BottomSheet from './BottomSheet';
import SegmentedControl from '@/components/ui/SegmentedControl';
import SheetScroll from '@/components/ui/SheetScroll';
import {
  HoldStepButton,
  sheetPalette,
  useValueFeedback,
  type SheetPalette,
} from '@/components/song-sheet/sheetKit';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { themeColors, UIColors } from '@/constants/colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import {
  DEFAULT_FONT_SIZE_EM,
  type SongSettings,
} from '@/contexts/SettingsContext';
import { CHORUS_STYLES, type ChorusStyle } from '@/utils/songSheetLayout';
import { getNativeFontFamily } from '@/utils/fontUtils';
import { h } from '@/utils/haptics';

interface FontOption {
  name: string;
  cssValue: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  availableFonts: FontOption[];
  currentFontSize: number;
  currentFontFamily: string;
  onSetFontSize: (size: number) => void;
  onSetFontFamily: (family: string) => void;
  /** Los acordes: aquí también, que en el menú no se encontraban. */
  chordsVisible: boolean;
  onToggleChords: () => void;
  /** Cómo se ve la hoja (estribillo, números, aire). Sin definir, no sale. */
  view?: SheetViewOptions;
}

type SheetTheme = 'auto' | 'stage' | 'sun';
type SheetColumns = 0 | 1 | 2 | 3;

/** Un tema de la hoja con sus colores de verdad, para enseñarlo. */
export interface SheetThemeOption {
  id: SheetTheme;
  name: string;
  bg: string;
  text: string;
  chord: string;
}

export type SheetViewPatch = Partial<
  Pick<
    SongSettings,
    'chorusStyle' | 'chorusLabel' | 'verseNumbers' | 'airy' | 'songMap'
  > & { sheetTheme: SheetTheme; sheetColumns: SheetColumns }
>;

export interface SheetViewOptions {
  /** La canción tiene estribillo: se ofrecen sus variantes y la etiqueta. */
  hasChorus: boolean;
  /** La canción lleva números de estrofa. */
  hasVerseNumbers: boolean;
  chorusStyle: ChorusStyle;
  chorusLabel: boolean;
  verseNumbers: boolean;
  airy: boolean;
  /**
   * La canción tiene mapa («1 · E · 2 · E×2») y si se enseña. Sin definir,
   * el ajuste no sale (canciones sin estribillo ni puente que ubicar).
   */
  songMap?: { available: boolean; on: boolean };
  /** Tema del Atril (MCM Cantoral). Sin definir, no sale. */
  sheetTheme?: { value: SheetTheme; options: SheetThemeOption[] };
  /**
   * Columnas de la hoja (MCM Cantoral, pantallas anchas). Sin definir, no
   * sale (en el móvil no caben dos).
   */
  columns?: SheetColumns;
  onChange: (patch: SheetViewPatch) => void;
}

/** Columnas del Atril: «Auto» = las que quepan (y en páginas si no cabe). */
const SHEET_COLUMNS: { value: `${SheetColumns}`; label: string }[] = [
  { value: '0', label: 'Auto' },
  { value: '1', label: 'Una' },
  { value: '2', label: 'Dos' },
  { value: '3', label: 'Tres' },
];

/** Lo de serie de lo que va en «Más ajustes», para poder volver. */
const VIEW_DEFAULTS = {
  chorusStyle: 'negrita',
  chorusLabel: true,
  verseNumbers: true,
  airy: false,
  songMap: false,
} as const satisfies SheetViewPatch;

const MIN_SIZE = 0.6;
const MAX_SIZE = 2.0;
const STEP = 0.1;
/** Sumar 0,1 en coma flotante acaba en 1,2000000000000002: se redondea. */
const round1 = (n: number) => Math.round(n * 10) / 10;

export default function SongFontBottomSheet({
  visible,
  onClose,
  availableFonts,
  currentFontSize,
  currentFontFamily,
  onSetFontSize,
  onSetFontFamily,
  chordsVisible,
  onToggleChords,
  view,
}: Props) {
  const p = sheetPalette(useColorScheme() === 'dark');

  // «Más ajustes» empieza plegado cada vez que se abre la hoja (ajuste
  // durante el render, el patrón de React para «cambió una prop»).
  const [moreOpen, setMoreOpen] = useState(false);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setMoreOpen(false);
  }

  const defaultFamily = availableFonts[0]?.cssValue ?? currentFontFamily;
  const isMoreModified =
    currentFontFamily !== defaultFamily ||
    (!!view &&
      (view.chorusStyle !== VIEW_DEFAULTS.chorusStyle ||
        view.chorusLabel !== VIEW_DEFAULTS.chorusLabel ||
        view.verseNumbers !== VIEW_DEFAULTS.verseNumbers ||
        view.airy !== VIEW_DEFAULTS.airy ||
        (view.songMap?.on ?? false) !== VIEW_DEFAULTS.songMap));

  const resetMore = () => {
    h.tap();
    onSetFontFamily(defaultFamily);
    view?.onChange(VIEW_DEFAULTS);
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Letra y vista">
      <SheetScroll contentContainerStyle={styles.container}>
        <Group palette={p}>
          <SizeRow
            palette={p}
            value={currentFontSize}
            onChange={onSetFontSize}
          />
          <ToggleRow
            palette={p}
            icon="music-note"
            name="Acordes"
            on={chordsVisible}
            onChange={onToggleChords}
          />
        </Group>

        {view?.sheetTheme && (
          <ThemeSwatches
            palette={p}
            options={view.sheetTheme.options}
            value={view.sheetTheme.value}
            onChange={(sheetTheme) => view.onChange({ sheetTheme })}
          />
        )}
        {view?.columns !== undefined && (
          <Field palette={p} label="Columnas">
            <SegmentedControl
              options={SHEET_COLUMNS}
              value={`${view.columns}`}
              onChange={(c) =>
                view.onChange({ sheetColumns: Number(c) as SheetColumns })
              }
              accessibilityLabel="Columnas"
            />
          </Field>
        )}

        <Group palette={p}>
          <PressableFeedback
            style={styles.moreRow}
            onPress={() => {
              h.tap();
              setMoreOpen((v) => !v);
            }}
            accessibilityRole="button"
            accessibilityState={{ expanded: moreOpen }}
            accessibilityLabel="Más ajustes"
          >
            <PressableFeedback.Highlight />
            {/* La fila va dentro: en web el resalte ocuparía un hueco. */}
            <View style={styles.moreContent}>
              <MaterialIcons name="tune" size={22} color={p.textSecondary} />
              <Text style={[styles.rowText, styles.grow, { color: p.text }]}>
                Más ajustes
              </Text>
              <MaterialIcons
                name={moreOpen ? 'expand-less' : 'expand-more'}
                size={24}
                color={p.textSecondary}
              />
            </View>
          </PressableFeedback>
        </Group>

        {moreOpen && (
          <>
            <Field palette={p} label="Fuente">
              <Choices
                palette={p}
                group="Fuente"
                options={availableFonts.map((f) => ({
                  id: f.cssValue,
                  name: f.name,
                }))}
                value={currentFontFamily}
                onChange={onSetFontFamily}
                renderSample={(cssValue, color) => {
                  const fontFamily = getNativeFontFamily(cssValue);
                  return (
                    <Text
                      style={[
                        styles.fontSample,
                        { color },
                        fontFamily ? { fontFamily } : null,
                      ]}
                    >
                      Aa
                    </Text>
                  );
                }}
              />
            </Field>
            {view && <ViewFields palette={p} view={view} />}
            {isMoreModified && (
              <PressableFeedback
                style={styles.reset}
                onPress={resetMore}
                accessibilityRole="button"
              >
                <PressableFeedback.Highlight />
                <Text style={[styles.rowText, { color: p.active.fg }]}>
                  Dejarlo como venía
                </Text>
              </PressableFeedback>
            )}
          </>
        )}
      </SheetScroll>
    </BottomSheet>
  );
}

/**
 * El tamaño: «A» pequeña, lo que hay y «A» grande, en una sola pieza. Tocar el porcentaje
 * vuelve al original. Sin muestra: la hoja es baja y la canción se ve detrás.
 */
function SizeRow({
  palette: p,
  value,
  onChange,
}: {
  palette: SheetPalette;
  value: number;
  onChange: (size: number) => void;
}) {
  const isModified = Math.abs(value - DEFAULT_FONT_SIZE_EM) > 0.001;
  const atMin = value <= MIN_SIZE + 0.001;
  const atMax = value >= MAX_SIZE - 0.001;
  const percentage = Math.round((value / DEFAULT_FONT_SIZE_EM) * 100);

  // Igual que el tono: al repetir manteniendo pulsado el prop llega con un
  // frame de retraso, y sin el ref se perdían pasos.
  const sizeRef = useRef(value);
  useEffect(() => {
    sizeRef.current = value;
  }, [value]);

  const feedback = useValueFeedback(percentage);
  const step = (delta: number) => {
    const next = round1(
      Math.min(MAX_SIZE, Math.max(MIN_SIZE, sizeRef.current + delta)),
    );
    if (next === round1(sizeRef.current)) return;
    sizeRef.current = next;
    h.select();
    onChange(next);
  };
  const blocked = () => {
    h.limit();
    feedback.nudge();
  };

  return (
    <View style={styles.sizeRow}>
      <HoldStepButton
        palette={p}
        style={styles.stepBtn}
        onStep={() => step(-STEP)}
        onBlocked={blocked}
        disabled={atMin}
        accessibilityLabel="Letra más pequeña"
      >
        <Text style={[styles.smallA, { color: atMin ? p.disabled : p.text }]}>
          A
        </Text>
      </HoldStepButton>

      <PressableFeedback
        style={styles.sizeValue}
        isDisabled={!isModified}
        onPress={() => {
          h.tap();
          onChange(DEFAULT_FONT_SIZE_EM);
        }}
        accessibilityRole="button"
        accessibilityLiveRegion="polite"
        accessibilityLabel={`Tamaño de letra al ${percentage} por ciento`}
        accessibilityHint={
          isModified ? 'Toca para volver al tamaño original' : undefined
        }
      >
        <PressableFeedback.Highlight />
        <Animated.View style={feedback.style}>
          <Animated.Text
            style={[styles.percent, feedback.popStyle, { color: p.text }]}
          >
            {percentage}%
          </Animated.Text>
        </Animated.View>
        {isModified && (
          <Text style={[styles.sizeReset, { color: p.textSecondary }]}>
            Volver al 100%
          </Text>
        )}
      </PressableFeedback>

      <HoldStepButton
        palette={p}
        style={styles.stepBtn}
        onStep={() => step(STEP)}
        onBlocked={blocked}
        disabled={atMax}
        accessibilityLabel="Letra más grande"
      >
        <Text style={[styles.largeA, { color: atMax ? p.disabled : p.text }]}>
          A
        </Text>
      </HoldStepButton>
    </View>
  );
}

/** El estribillo y los interruptores: lo que la canción tenga. */
function ViewFields({
  palette: p,
  view,
}: {
  palette: SheetPalette;
  view: SheetViewOptions;
}) {
  return (
    <>
      {view.hasChorus && (
        <Field palette={p} label="Estribillo">
          <Choices
            palette={p}
            group="Estribillo"
            options={CHORUS_STYLES}
            value={view.chorusStyle}
            onChange={(chorusStyle) => view.onChange({ chorusStyle })}
            renderSample={(id, color) => (
              <ChorusPreview id={id} color={color} />
            )}
          />
        </Field>
      )}
      <Group palette={p}>
        {view.hasChorus && (
          <ToggleRow
            palette={p}
            name="Poner «Estribillo» encima"
            on={view.chorusLabel}
            onChange={(chorusLabel) => view.onChange({ chorusLabel })}
          />
        )}
        {view.hasVerseNumbers && (
          <ToggleRow
            palette={p}
            name="Números de estrofa"
            on={view.verseNumbers}
            onChange={(verseNumbers) => view.onChange({ verseNumbers })}
          />
        )}
        <ToggleRow
          palette={p}
          name="Más aire entre líneas"
          on={view.airy}
          onChange={(airy) => view.onChange({ airy })}
        />
        {view.songMap?.available && (
          <ToggleRow
            palette={p}
            name="Mapa de la canción"
            on={view.songMap.on}
            onChange={(songMap) => view.onChange({ songMap })}
          />
        )}
      </Group>
    </>
  );
}

/**
 * Un grupo de filas, como en los ajustes de iOS: una superficie y una raya
 * fina entre fila y fila. Nada con caja propia dentro.
 */
function Group({
  palette: p,
  children,
}: {
  palette: SheetPalette;
  children: React.ReactNode;
}) {
  const line = themeColors(useColorScheme() === 'dark').separator;
  return (
    <View style={[styles.group, { backgroundColor: p.group }]}>
      {React.Children.toArray(children).map((row, i) => (
        <React.Fragment key={i}>
          {i > 0 && <View style={[styles.line, { backgroundColor: line }]} />}
          {row}
        </React.Fragment>
      ))}
    </View>
  );
}

/** Los temas de la hoja, cada uno pintado con sus colores. */
function ThemeSwatches({
  palette: p,
  options,
  value,
  onChange,
}: {
  palette: SheetPalette;
  options: SheetThemeOption[];
  value: SheetTheme;
  onChange: (id: SheetTheme) => void;
}) {
  const line = themeColors(useColorScheme() === 'dark').separator;
  return (
    <View style={styles.swatches} accessibilityRole="radiogroup">
      {options.map((o) => {
        const isActive = o.id === value;
        return (
          <PressableFeedback
            key={o.id}
            style={styles.swatchItem}
            onPress={() => {
              if (isActive) return;
              h.select();
              onChange(o.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={`Pantalla: ${o.name}`}
          >
            {/* El aro va por fuera: elegir no mueve ni encoge la muestra. */}
            <View
              style={[
                styles.swatchRing,
                { borderColor: isActive ? p.active.fg : 'transparent' },
              ]}
            >
              <View
                style={[
                  styles.swatch,
                  { backgroundColor: o.bg, borderColor: line },
                ]}
              >
                <Text style={[styles.swatchChord, { color: o.chord }]}>DO</Text>
                <Text style={[styles.swatchText, { color: o.text }]}>Aa</Text>
              </View>
            </View>
            <Text
              style={[
                styles.swatchName,
                { color: isActive ? p.text : p.textSecondary },
                isActive && styles.swatchNameActive,
              ]}
              numberOfLines={1}
            >
              {o.name}
            </Text>
          </PressableFeedback>
        );
      })}
    </View>
  );
}

/** Un ajuste: su nombre y, debajo, lo que se elige. Sin caja. */
function Field({
  palette: p,
  label,
  children,
}: {
  palette: SheetPalette;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: p.textSecondary }]}>
        {label}
      </Text>
      {children}
    </View>
  );
}

/** Opciones que se eligen viendo una muestra. Solo la elegida lleva fondo. */
function Choices<T extends string>({
  palette: p,
  group,
  options,
  value,
  onChange,
  renderSample,
}: {
  palette: SheetPalette;
  group: string;
  options: readonly { id: T; name: string }[];
  value: T;
  onChange: (id: T) => void;
  renderSample: (id: T, color: string) => React.ReactNode;
}) {
  return (
    <View style={styles.choices} accessibilityRole="radiogroup">
      {options.map((o) => {
        const isActive = o.id === value;
        return (
          <PressableFeedback
            key={o.id}
            style={[
              styles.choice,
              isActive && { backgroundColor: p.active.bg },
            ]}
            onPress={() => {
              if (isActive) return;
              h.select();
              onChange(o.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={`${group}: ${o.name}`}
          >
            <PressableFeedback.Highlight />
            {renderSample(o.id, isActive ? p.active.fg : p.text)}
            <Text
              style={[
                styles.choiceLabel,
                { color: isActive ? p.active.fg : p.textSecondary },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {o.name}
            </Text>
          </PressableFeedback>
        );
      })}
    </View>
  );
}

function ToggleRow({
  palette: p,
  icon,
  name,
  on,
  onChange,
}: {
  palette: SheetPalette;
  icon?: keyof typeof MaterialIcons.glyphMap;
  name: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const off = themeColors(useColorScheme() === 'dark').separator;
  return (
    <View style={styles.toggleRow}>
      {icon && <MaterialIcons name={icon} size={22} color={p.textSecondary} />}
      <Text style={[styles.rowText, styles.grow, { color: p.text }]}>
        {name}
      </Text>
      <Switch
        value={on}
        onValueChange={(next) => {
          h.toggle();
          onChange(next);
        }}
        trackColor={{ false: off, true: UIColors.accentYellow }}
        thumbColor="#fff"
        // En web, el botón encendido va aparte (si no, sale verde azulado).
        {...(Platform.OS === 'web' ? { activeThumbColor: '#fff' } : null)}
        accessibilityLabel={name}
      />
    </View>
  );
}

/** Las variantes del estribillo dibujadas en pequeño, como se verán. */
export function ChorusPreview({
  id,
  color,
}: {
  id: ChorusStyle;
  color: string;
}) {
  const bold = id !== 'raya';
  const caps = id === 'mayus' || id === 'clasico';
  const bar = id === 'raya' || id === 'negrita' || id === 'mayus';
  return (
    <View
      style={[
        styles.chorusPreview,
        bar && styles.chorusPreviewBar,
        id === 'sangrado' && styles.chorusPreviewIndent,
      ]}
    >
      <Text
        style={[
          styles.chorusPreviewText,
          { color, fontWeight: bold ? '800' : '400' },
        ]}
      >
        {caps ? 'AA' : 'Aa'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  group: {
    borderRadius: radii.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  line: {
    height: StyleSheet.hairlineWidth,
    marginLeft: spacing.md,
  },
  sizeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  // Sin caja propia: los dos ± y el número son una sola pieza.
  stepBtn: {
    width: 88,
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  swatches: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  swatchItem: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radii.lg,
  },
  swatchRing: {
    alignSelf: 'stretch',
    padding: 2,
    borderWidth: 2,
    borderRadius: radii.lg,
    borderCurve: 'continuous',
  },
  swatch: {
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    borderCurve: 'continuous',
  },
  swatchChord: {
    ...typography.micro,
    fontWeight: '700',
  },
  swatchText: {
    ...typography.h3,
    fontWeight: '700',
  },
  swatchName: {
    ...typography.caption,
  },
  swatchNameActive: { fontWeight: '600' },
  // Los ± del tamaño son una «A» pequeña y una grande: dicen qué hacen sin
  // tener que leer nada, como en los lectores de iOS.
  smallA: {
    ...typography.subhead,
    fontWeight: '700',
  },
  largeA: {
    ...typography.h2,
    fontWeight: '700',
  },
  sizeValue: {
    flex: 1,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
  },
  percent: {
    ...typography.h2,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  // Fuera del flujo: el número se queda centrado, aparezca o no.
  sizeReset: {
    ...typography.micro,
    position: 'absolute',
    bottom: 2,
  },
  field: {
    gap: spacing.sm,
  },
  fieldLabel: {
    ...typography.caption,
    fontWeight: '600',
  },
  rowText: {
    ...typography.body,
  },
  grow: { flex: 1 },
  moreRow: {
    minHeight: 52,
    justifyContent: 'center',
  },
  moreContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: spacing.md,
  },
  choices: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  choice: {
    flex: 1,
    minHeight: 64,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  choiceLabel: {
    ...typography.micro,
    textAlign: 'center',
  },
  fontSample: {
    ...typography.h3,
    fontWeight: '700',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: spacing.md,
  },
  reset: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
  },
  chorusPreview: {
    height: 26,
    justifyContent: 'center',
  },
  chorusPreviewBar: {
    borderLeftWidth: 3,
    borderLeftColor: UIColors.accentYellow,
    paddingLeft: spacing.xs,
  },
  chorusPreviewIndent: {
    paddingLeft: spacing.sm,
  },
  chorusPreviewText: {
    ...typography.h3,
  },
});
