import React from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@/components/ui/icons';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { HABITS, warm } from '@/components/contigo/theme';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii } from '@/constants/uiStyles';
import { useRepeatPress } from '@/hooks/useRepeatPress';
import { CHROME_MAX_FONT_SCALE } from '@/hooks/useLargeText';
import { onColor } from '@/utils/colorUtils';
import { h } from '@/utils/haptics';
import {
  PRAYER_AMBIENTS,
  PRAYER_AMBIENT_IDS,
  PRAYER_SOUNDS,
  PRAYER_SOUND_IDS,
  type PrayerAmbientId,
  type PrayerSoundId,
} from '@/utils/prayerSounds';
import {
  INTERVAL_OPTIONS,
  MINUTE_PRESETS,
  PREP_OPTIONS,
  minutesLabel,
  stepTimerMinutes,
  VOLUME_OPTIONS,
  type PrayerBellSound,
  type PrayerTimerConfig,
  type PrayerVolume,
} from '@/utils/prayerTimer';
import { offerKeepAwake } from '@/utils/prayerCapabilities';
import { vibrateBell } from '@/utils/prayerVibration';

type IconName = React.ComponentProps<typeof MaterialIcons>['name'];

/** Un icono para cada sonido en el selector. */
const SOUND_ICONS: Record<PrayerBellSound, IconName> = {
  cuenco: 'blur-circular',
  gong: 'album',
  campana: 'notifications-none',
  cristal: 'water-drop',
  vibracion: 'vibration',
};

const SOUND_CHOICES: {
  id: PrayerBellSound;
  label: string;
  hint: string;
}[] = [
  ...PRAYER_SOUND_IDS.map((id) => ({
    id,
    label: PRAYER_SOUNDS[id].label,
    hint: PRAYER_SOUNDS[id].hint,
  })),
  { id: 'vibracion', label: 'Vibración', hint: 'Sin sonido, en la mano' },
];

/**
 * Antes de empezar: cuánto, con qué sonido y cómo. Territorio Contigo
 * (dorado y beige, claro u oscuro); lo de durante el rato es de noche
 * (`TimerRunning`).
 */
export default function TimerSetup({
  config,
  onChange,
  onPreview,
  onStart,
  isDark,
  topInset,
  bottomInset,
  ringsWhenLocked,
}: {
  config: PrayerTimerConfig;
  onChange: (patch: Partial<PrayerTimerConfig>) => void;
  onPreview: (sound: PrayerSoundId, volume?: PrayerVolume) => void;
  onStart: () => void;
  isDark: boolean;
  topInset: number;
  bottomInset: number;
  /** Desde la 2.7 las campanas suenan con el móvil bloqueado. */
  ringsWhenLocked: boolean;
}) {
  const W = warm(isDark);
  const accent = HABITS.oracion.grad[1];
  const accentInk = onColor(accent);

  // Con la pulsación mantenida los pasos llegan antes de que React repinte:
  // el valor vigente va también en una ref (como en «Mi rato de oración»).
  const minutesRef = React.useRef(config.minutes);
  React.useEffect(() => {
    minutesRef.current = config.minutes;
  }, [config.minutes]);
  const stepBy = (dir: 1 | -1) => {
    const current = minutesRef.current;
    const next = stepTimerMinutes(current, dir);
    if (next === current) {
      h.limit();
      return false;
    }
    minutesRef.current = next;
    onChange({ minutes: next });
    h.select();
    return true;
  };
  const minus = useRepeatPress(() => stepBy(-1));
  const plus = useRepeatPress(() => stepBy(1));

  const card = [
    styles.card,
    { backgroundColor: W.bgCard, borderColor: W.border, shadowColor: W.shadow },
  ];
  const label = [styles.label, { color: W.textSec }];

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: topInset, paddingBottom: bottomInset + CTA_SPACE },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Duración ── */}
        <View style={card}>
          <Text style={label}>Duración</Text>
          <View style={styles.dialRow}>
            <PressableFeedback
              {...minus}
              accessibilityRole="button"
              accessibilityLabel="Menos tiempo"
              style={[styles.stepBtn, { backgroundColor: W.accentLight }]}
            >
              <MaterialIcons name="remove" size={26} color={W.accentText} />
            </PressableFeedback>
            <View
              style={styles.dialCenter}
              accessibilityLabel={minutesLabel(config.minutes)}
            >
              <Text
                style={[styles.dialNumber, { color: W.text }]}
                // Un número de 88 pt: con letra del sistema enorme no cabría.
                maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
              >
                {config.minutes}
              </Text>
              <Text style={[styles.dialUnit, { color: W.textSec }]}>
                {config.minutes === 1 ? 'minuto' : 'minutos'}
              </Text>
            </View>
            <PressableFeedback
              {...plus}
              accessibilityRole="button"
              accessibilityLabel="Más tiempo"
              style={[styles.stepBtn, { backgroundColor: W.accentLight }]}
            >
              <MaterialIcons name="add" size={26} color={W.accentText} />
            </PressableFeedback>
          </View>
          <View style={styles.presetRow}>
            {MINUTE_PRESETS.map((m) => {
              const active = m === config.minutes;
              return (
                <PressableFeedback
                  key={m}
                  onPress={() => {
                    h.select();
                    onChange({ minutes: m });
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={minutesLabel(m)}
                  style={[
                    styles.preset,
                    {
                      backgroundColor: active ? accent : W.accentLight,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      { color: active ? accentInk : W.accentText },
                    ]}
                  >
                    {m}′
                  </Text>
                </PressableFeedback>
              );
            })}
          </View>
        </View>

        {/* ── Sonido: rejilla de tres, la pista del elegido debajo ── */}
        <View style={card}>
          <Text style={label}>Sonido de la campana</Text>
          <View
            style={styles.soundGrid}
            accessibilityRole="radiogroup"
            accessibilityLabel="Sonido de la campana"
          >
            {SOUND_CHOICES.map((s) => {
              const active = s.id === config.sound;
              return (
                <PressableFeedback
                  key={s.id}
                  onPress={() => {
                    onChange({ sound: s.id });
                    if (s.id === 'vibracion') vibrateBell('start');
                    else onPreview(s.id);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={`${s.label}. ${s.hint}`}
                  accessibilityHint="Suena para que lo escuches"
                  style={[
                    styles.soundTile,
                    {
                      backgroundColor: active ? W.accentLight : W.bg,
                      borderColor: active ? W.accent : W.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.soundIcon,
                      { backgroundColor: active ? accent : W.accentLight },
                    ]}
                  >
                    <MaterialIcons
                      name={SOUND_ICONS[s.id]}
                      size={22}
                      color={active ? accentInk : W.accentText}
                    />
                  </View>
                  <Text
                    style={[
                      styles.soundLabel,
                      { color: active ? W.accentText : W.text },
                    ]}
                    numberOfLines={1}
                  >
                    {s.label}
                  </Text>
                </PressableFeedback>
              );
            })}
          </View>
          <View style={styles.soundHintRow}>
            <MaterialIcons
              name={config.sound === 'vibracion' ? 'vibration' : 'volume-up'}
              size={14}
              color={W.textSec}
            />
            <Text
              style={[styles.optionHint, styles.noTop, { color: W.textSec }]}
            >
              {SOUND_CHOICES.find((c) => c.id === config.sound)?.hint}
              {config.sound === 'vibracion'
                ? ' · solo con la pantalla encendida'
                : ' · toca para escucharlo'}
            </Text>
          </View>
          {config.sound !== 'vibracion' ? (
            <>
              <Text style={[label, styles.labelGap]}>Volumen</Text>
              <SegmentedControl<PrayerVolume>
                options={VOLUME_OPTIONS.map((v) => ({
                  value: v,
                  label: VOLUME_LABELS[v],
                }))}
                value={config.volume}
                onChange={(volume) => {
                  onChange({ volume });
                  // Que se oiga cómo queda, para no llevarse un susto.
                  if (config.sound !== 'vibracion') {
                    onPreview(config.sound, volume);
                  }
                }}
                accentColor={accent}
                accessibilityLabel="Volumen de la campana"
              />
              <Text style={[styles.optionHint, { color: W.textSec }]}>
                Sobre el volumen del móvil. Suena al cambiarlo.
              </Text>
            </>
          ) : null}
        </View>

        {/* ── Fondo, preparación e intervalos ── */}
        <View style={card}>
          <Text style={label}>Fondo</Text>
          <SegmentedControl<PrayerAmbientId>
            options={PRAYER_AMBIENT_IDS.map((id) => ({
              value: id,
              label: PRAYER_AMBIENTS[id].label,
            }))}
            value={config.ambient}
            onChange={(ambient) => onChange({ ambient })}
            accentColor={accent}
            accessibilityLabel="Sonido de fondo"
          />
          <Text style={[styles.optionHint, { color: W.textSec }]}>
            {PRAYER_AMBIENTS[config.ambient].hint}
          </Text>

          <Text style={[label, styles.labelGap]}>Para acomodarte</Text>
          <SegmentedControl<string>
            options={PREP_OPTIONS.map((s) => ({
              value: String(s),
              label: s === 0 ? 'Empezar ya' : `${s} s`,
            }))}
            value={String(config.prepSeconds)}
            onChange={(v) => onChange({ prepSeconds: Number(v) })}
            accentColor={accent}
            accessibilityLabel="Tiempo para acomodarte antes de la primera campana"
          />

          <Text style={[label, styles.labelGap]}>Campana a mitad</Text>
          <SegmentedControl<string>
            options={INTERVAL_OPTIONS.map((m) => ({
              value: String(m),
              label: m === 0 ? 'No' : `Cada ${m}′`,
            }))}
            value={String(config.intervalMinutes)}
            onChange={(v) => onChange({ intervalMinutes: Number(v) })}
            accentColor={accent}
            accessibilityLabel="Campana suave cada cierto tiempo"
          />
        </View>

        {/* ── Pantalla: solo cuando hace falta (ver `offerKeepAwake`) ── */}
        {offerKeepAwake(ringsWhenLocked, config.sound) ? (
          <View style={[card, styles.switchRow]}>
            <View style={styles.switchText}>
              <Text style={[styles.switchLabel, { color: W.text }]}>
                Pantalla encendida durante el rato
              </Text>
              <Text style={[styles.optionHint, { color: W.textSec }]}>
                {config.sound === 'vibracion'
                  ? 'La vibración solo llega con la app delante.'
                  : 'Con el móvil bloqueado la campana no suena; al terminar te llega un aviso.'}
              </Text>
            </View>
            <Switch
              value={config.keepAwake}
              onValueChange={(v) => {
                h.toggle();
                onChange({ keepAwake: v });
              }}
              trackColor={{ false: W.bgDeep, true: accent }}
              thumbColor="#fff"
              accessibilityLabel="Pantalla encendida durante el rato"
            />
          </View>
        ) : null}
      </ScrollView>
      {/* «Empezar» siempre a mano: flota abajo sobre un fundido del fondo,
          así se puede elegir la duración y empezar sin bajar hasta el final. */}
      <View pointerEvents="box-none" style={styles.ctaBar}>
        <LinearGradient
          pointerEvents="none"
          colors={[W.bgGradient[1] + '00', W.bgGradient[1]]}
          style={styles.ctaFade}
        />
        <View
          style={{
            backgroundColor: W.bgGradient[1],
            paddingBottom: bottomInset,
          }}
        >
          <View style={styles.ctaInner}>
            <AppPrimaryButton
              label={`Empezar · ${minutesLabel(config.minutes)}`}
              icon="self-improvement"
              onPress={onStart}
              color={accent}
              textColor={accentInk}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

/** Lo que ocupa la barra de «Empezar», para que el scroll no deje nada debajo. */
const CTA_SPACE = 72;

const VOLUME_LABELS: Record<PrayerVolume, string> = {
  suave: 'Suave',
  medio: 'Medio',
  fuerte: 'Fuerte',
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  ctaBar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  ctaFade: { height: spacing.lg },
  ctaInner: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  content: {
    paddingHorizontal: spacing.md,
    gap: spacing.md,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    borderWidth: 1,
    borderRadius: radii.xl,
    padding: spacing.md,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 1,
  },
  label: {
    ...typography.sectionLabel,
    marginBottom: spacing.sm,
  },
  labelGap: { marginTop: spacing.md },
  dialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepBtn: {
    width: 52,
    height: 52,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialCenter: { alignItems: 'center', flex: 1 },
  dialNumber: {
    ...typography.display,
    fontWeight: '200',
    fontVariant: ['tabular-nums'],
  },
  dialUnit: { ...typography.subhead, fontWeight: '600', marginTop: -6 },
  presetRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  preset: {
    minWidth: 48,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: { ...typography.button, fontVariant: ['tabular-nums'] },
  // Tres por fila y la segunda centrada: todas del mismo ancho.
  soundGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  soundTile: {
    width: '31%',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  soundIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundLabel: { ...typography.subhead, fontWeight: '600' },
  soundHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  noTop: { marginTop: 0, flex: 1 },
  optionHint: { ...typography.caption, marginTop: spacing.xs },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  switchText: { flex: 1 },
  switchLabel: { ...typography.body, fontWeight: '600' },
});
