// La tarjeta de un recordatorio (evangelio, oración o revisión): interruptor,
// hasta tres horas —cada una con SUS días de la semana—, el texto del aviso y
// cómo se verá.
// La pinta `app/(tabs)/contigo/recordatorios.tsx`, una por hábito.

import React, { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import AppTextField from '@/components/ui/AppTextField';
import { HABITS, type WarmTheme } from '@/components/contigo/theme';
import ReminderTimeChip from '@/components/contigo/ReminderTimeChip';
import { CONTIGO_REMINDER_TEXTS } from '@/constants/contigoReminderTexts';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii, shadows } from '@/constants/uiStyles';
import { h } from '@/utils/haptics';
import {
  CUSTOM_TEXT,
  CUSTOM_TEXT_MAX,
  MAX_TIMES,
  PHRASE_TEXT,
  daysSummary,
  reminderMessage,
  reminderSummary,
  slotDays,
  supportsPhrase,
  type HabitReminder,
  type ReminderHabit,
  type ReminderPhrase,
} from '@/utils/contigoReminders';

const ORDINALS = ['1.º', '2.º', '3.º'];
const DAY_LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const DAY_NAMES = [
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
  'domingo',
];

/** Color de primer plano y tinte de cada hábito (los de `warm()`). */
function tone(W: WarmTheme, habit: ReminderHabit) {
  if (habit === 'evangelio') return { fg: W.blue, bg: W.blueLight };
  if (habit === 'revision') return { fg: W.purple, bg: W.purpleLight };
  // El dorado como TEXTO es `accentText` (el `accent` no llega a 4,5:1).
  return { fg: W.accentText, bg: W.accentLight };
}

export interface ReminderCardProps {
  habit: ReminderHabit;
  reminder: HabitReminder;
  W: WarmTheme;
  isDark: boolean;
  onToggle: (enabled: boolean) => void;
  onTime: (index: number, value: string) => void;
  onAddTime: () => void;
  onRemoveTime: (index: number) => void;
  /** Enciende o apaga el día `day` de la hora nº `index`. */
  onDay: (index: number, day: number) => void;
  onText: (textIndex: number, customText?: string) => void;
  /** La frase de hoy, para la vista previa del aviso con «la frase del día». */
  phrase?: ReminderPhrase | null;
}

export default function ReminderCard({
  habit,
  reminder,
  W,
  isDark,
  onToggle,
  onTime,
  onAddTime,
  onRemoveTime,
  onDay,
  onText,
  phrase,
}: ReminderCardProps) {
  const [picking, setPicking] = useState(false);
  const { fg, bg } = tone(W, habit);
  const meta = HABITS[habit];
  const texts = CONTIGO_REMINDER_TEXTS[habit];
  const isCustom = reminder.textIndex === CUSTOM_TEXT;
  const subtitle = reminder.enabled
    ? reminderSummary(reminder)
    : 'Sin recordatorio';
  const daysOf = reminder.times.map((t) => slotDays(reminder, t));
  // Qué aviso es cada hora el día que suena: el 1.º lleva el texto elegido y
  // los demás insisten. Con días distintos (6:15 entre semana, 7:30 el fin de
  // semana) cada una es la primera de su día.
  const dayIndex = daysOf.map(
    (days, i) =>
      daysOf.slice(0, i).filter((prev) => prev.some((d) => days.includes(d)))
        .length,
  );
  const sameDays = daysOf.every((d) => d.join() === daysOf[0]?.join());

  return (
    <View
      style={[
        styles.card,
        shadows.card,
        { backgroundColor: W.bgCard, borderColor: W.border },
      ]}
    >
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: bg }]}>
          <MaterialIcons name={meta.icon as never} size={26} color={fg} />
        </View>
        <View style={styles.headText}>
          <Text style={[styles.name, { color: W.text }]}>{meta.label}</Text>
          <Text style={[styles.sub, { color: W.textSec }]}>{subtitle}</Text>
        </View>
        <Switch
          value={reminder.enabled}
          onValueChange={(v) => {
            h.toggle();
            onToggle(v);
          }}
          trackColor={{ false: W.bgDeep, true: fg }}
          accessibilityLabel={`Recordatorio de ${meta.label}`}
        />
      </View>

      {reminder.enabled ? (
        <View style={styles.body}>
          <View>
            <Text style={[styles.label, { color: W.textSec }]}>
              Cuándo y qué días
            </Text>
            <View style={styles.slots}>
              {reminder.times.map((t, i) => (
                <View
                  key={`${i}-${t}`}
                  style={[styles.slot, { backgroundColor: W.bg }]}
                >
                  <View style={styles.slotHead}>
                    <ReminderTimeChip
                      value={t}
                      ordinal={ORDINALS[i]}
                      tint={fg}
                      tintBg={bg}
                      textColor={W.text}
                      isDark={isDark}
                      onChange={(v) => onTime(i, v)}
                      onRemove={
                        reminder.times.length > 1
                          ? () => onRemoveTime(i)
                          : undefined
                      }
                    />
                    <Text
                      style={[styles.slotDays, { color: W.textSec }]}
                      numberOfLines={2}
                    >
                      {daysSummary(daysOf[i])}
                    </Text>
                  </View>
                  <View style={styles.days}>
                    {DAY_LETTERS.map((letter, d) => {
                      const day = d + 1;
                      const on = daysOf[i].includes(day);
                      return (
                        <PressableFeedback
                          key={day}
                          onPress={() => {
                            h.select();
                            onDay(i, day);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`${DAY_NAMES[d]}, aviso de las ${t}`}
                          accessibilityState={{ selected: on }}
                          hitSlop={6}
                          style={[
                            styles.day,
                            on
                              ? { backgroundColor: fg, borderColor: fg }
                              : { borderColor: W.border },
                          ]}
                        >
                          <Text
                            style={[
                              styles.dayText,
                              { color: on ? W.bgCard : W.textSec },
                            ]}
                          >
                            {letter}
                          </Text>
                        </PressableFeedback>
                      );
                    })}
                  </View>
                </View>
              ))}
              {reminder.times.length < MAX_TIMES ? (
                <PressableFeedback
                  onPress={() => {
                    h.add();
                    onAddTime();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Añadir otro aviso"
                  style={[styles.add, { borderColor: W.border }]}
                >
                  <MaterialIcons name="add" size={18} color={fg} />
                  <Text style={[styles.addText, { color: fg }]}>
                    Otro aviso
                  </Text>
                </PressableFeedback>
              ) : null}
            </View>
            <Text style={[styles.hint, { color: W.textSec }]}>
              {reminder.times.length > 1
                ? 'Cada aviso, sus días. Si un día suenan varios, los siguientes solo suenan si aún no lo has hecho.'
                : '¿Otra hora para otros días? Añade otro aviso.'}
            </Text>
          </View>

          <View>
            <Text style={[styles.label, { color: W.textSec }]}>
              Qué te decimos
            </Text>
            <View style={[styles.msg, { backgroundColor: W.bg }]}>
              <Text style={[styles.quote, { color: W.text }]}>
                {reminderMessage(habit, reminder, 0, phrase).body}
              </Text>
              <PressableFeedback
                onPress={() => setPicking((p) => !p)}
                accessibilityRole="button"
                accessibilityState={{ expanded: picking }}
                style={styles.change}
              >
                <Text style={[styles.changeText, { color: W.accentText }]}>
                  {picking ? 'Listo' : 'Cambiar'}
                </Text>
              </PressableFeedback>
              {picking ? (
                <View style={styles.options}>
                  {supportsPhrase(habit) ? (
                    <Option
                      label="La frase del día: un versículo del evangelio o una frase de María Rosa Molas, distinta cada día"
                      selected={reminder.textIndex === PHRASE_TEXT}
                      fg={fg}
                      W={W}
                      onPress={() => onText(PHRASE_TEXT)}
                    />
                  ) : null}
                  {texts.first.map((text, i) => (
                    <Option
                      key={i}
                      label={text}
                      selected={reminder.textIndex === i}
                      fg={fg}
                      W={W}
                      onPress={() => onText(i)}
                    />
                  ))}
                  <Option
                    label="Escribir el mío"
                    selected={isCustom}
                    fg={fg}
                    W={W}
                    onPress={() => onText(CUSTOM_TEXT, reminder.customText)}
                  />
                  {isCustom ? (
                    <AppTextField
                      value={reminder.customText}
                      onChangeText={(t) => onText(CUSTOM_TEXT, t)}
                      placeholder="Escribe lo que te gustaría leer"
                      multiline
                      maxLength={CUSTOM_TEXT_MAX}
                      accentColor={fg}
                      accessibilityLabel="Tu mensaje"
                    />
                  ) : null}
                </View>
              ) : null}
            </View>
          </View>

          <View style={[styles.preview, { backgroundColor: W.bgDeep }]}>
            <Text style={[styles.label, { color: W.textSec }]}>
              Así te llegará
            </Text>
            {reminder.times.map((t, i) => {
              const m = reminderMessage(habit, reminder, dayIndex[i], phrase);
              return (
                <View
                  key={`${i}-${t}`}
                  style={[styles.notif, { backgroundColor: W.bgCard }]}
                >
                  <Text style={[styles.notifTitle, { color: W.text }]}>
                    {m.title}
                  </Text>
                  <Text style={[styles.notifBody, { color: W.text }]}>
                    {m.body}
                  </Text>
                  <Text style={[styles.notifMeta, { color: W.textSec }]}>
                    {sameDays ? t : `${t} · ${daysSummary(daysOf[i])}`}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Option({
  label,
  selected,
  fg,
  W,
  onPress,
}: {
  label: string;
  selected: boolean;
  fg: string;
  W: WarmTheme;
  onPress: () => void;
}) {
  return (
    <PressableFeedback
      onPress={() => {
        h.select();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[
        styles.option,
        { backgroundColor: W.bgCard },
        selected ? { borderColor: fg } : { borderColor: 'transparent' },
      ]}
    >
      <View
        style={[
          styles.radio,
          selected
            ? { borderColor: fg, borderWidth: 6 }
            : { borderColor: W.border },
        ]}
      />
      <Text style={[styles.optionText, { color: W.text }]}>{label}</Text>
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headText: { flex: 1, minWidth: 0 },
  name: { ...typography.h3 },
  sub: { ...typography.subhead },
  body: {
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  label: { ...typography.overline, marginBottom: spacing.sm },
  slots: { gap: spacing.sm },
  slot: { borderRadius: radii.lg, padding: spacing.sm + 4, gap: spacing.sm },
  slotHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  slotDays: { ...typography.subhead, flex: 1, minWidth: 0 },
  add: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pillFull,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  addText: { ...typography.button },
  hint: { ...typography.caption, marginTop: spacing.sm },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: {
    width: 36,
    height: 36,
    borderRadius: radii.pillFull,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: { ...typography.button },
  msg: { borderRadius: radii.lg, padding: spacing.md, gap: spacing.sm },
  quote: { ...typography.body, fontWeight: '600' },
  change: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  changeText: { ...typography.button },
  options: { gap: spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm + 2,
    padding: spacing.sm + 4,
    borderRadius: radii.md,
    borderWidth: 2,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: radii.pillFull,
    borderWidth: 2,
    marginTop: 1,
  },
  optionText: { ...typography.subhead, flex: 1 },
  preview: { borderRadius: radii.lg, padding: spacing.md, gap: spacing.sm },
  notif: { borderRadius: radii.md, padding: spacing.sm + 4, gap: 2 },
  notifTitle: { ...typography.subhead, fontWeight: '700' },
  notifBody: { ...typography.subhead },
  notifMeta: { ...typography.footnote, marginTop: spacing.xs },
});
