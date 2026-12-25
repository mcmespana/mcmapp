// Los SEGUIMIENTOS de un monitor en su ficha (plan 06, regla 13;
// `PASAR-LISTA-SEGUIMIENTOS.md` §5 y §7 del plugin):
//
//   · Nunca se guardan en el móvil (`persist: false`): sin conexión, «Los
//     seguimientos necesitan conexión.».
//   · Sobre uno mismo el servidor no deja leer ni escribir nada: la sección
//     NO EXISTE (no una vacía con un alta que siempre falla).
//   · Segundo cierre: aunque el servidor ya filtre, aquí se vuelve a filtrar
//     con lo legible (`visibleFollowUps`).
//   · Por defecto, solo este curso; el botón suma el anterior sin pedir nada.
//   · El alta va por la cola: arriba con su `UploadStatus` hasta que sube.
//
// Quien acompaña lo ve en DOS secciones (`only`): los momentos de
// acompañamiento, arriba en la ficha (`AccompanimentSection`), y las incidencias y valoraciones más
// abajo. Quien solo coordina, en una.

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import AppTextField from '@/components/ui/AppTextField';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { comunicaNow } from '@/services/comunica';
import {
  FOLLOW_UP_TEXT_MAX,
  type FollowUp,
  type FollowUpType,
  type FollowUpWrite,
} from '@/services/comunica/contract';
import {
  useCoordinationWrites,
  useFollowUps,
} from '@/hooks/comunica/coordination';
import { useOutbox } from '@/hooks/comunica/useOutbox';
import { h } from '@/utils/haptics';
import { shortDayMonth } from '@/utils/comunica/dates';
import {
  ACCOMPANIMENT_WARNING,
  FOLLOW_UP_META,
  followUpsView,
  visibleFollowUps,
} from '@/utils/comunica/followUps';
import { madridDay } from '@/utils/comunica/madrid';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import { isNetwork } from '../comun/AreaState';
import DateTimeField from '../comun/DateTimeField';
import StatusChip from '../comun/StatusChip';
import UploadStatus from '../comun/UploadStatus';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { FichaSection } from '../grupos/FichaParts';

interface Props {
  monitorId: string;
  /** Solo estos tipos (para leer y para escribir). */
  only?: readonly FollowUpType[];
  title?: string;
  /**
   * Lo que va arriba de la tarjeta, con lo que se ha leído (`null`, nada) y
   * cómo abrir la hoja de escribir (si puede).
   */
  header?: (
    items: readonly FollowUp[] | null,
    write?: () => void,
  ) => React.ReactNode;
}

const NO_CONNECTION = 'Los seguimientos necesitan conexión.';

export default function FollowUps({
  monitorId,
  only,
  title = 'Seguimientos',
  header,
}: Props) {
  const t = useComunicaTheme();
  // Una nota de acompañamiento es un momento: se apunta con su botón.
  const moments = only?.length === 1 && only[0] === 'accompaniment';
  const q = useFollowUps(monitorId);
  const { pending, outbox } = useOutbox();
  const [showPrevious, setShowPrevious] = useState(false);
  const [writing, setWriting] = useState(false);

  if (q.error && !q.data) {
    return (
      <FichaSection title={title}>
        {header ? (
          <View style={[styles.card, { backgroundColor: t.card }]}>
            {header(null)}
          </View>
        ) : null}
        <Text style={[styles.body, { color: t.textSecondary }]}>
          {isNetwork(q.error)
            ? NO_CONNECTION
            : 'No se han podido cargar los seguimientos.'}
        </Text>
      </FichaSection>
    );
  }
  // Mientras llegan, la cabecera ya ocupa su sitio (si la hay).
  if (!q.data) {
    return header ? (
      <FichaSection title={title}>
        <View style={[styles.card, { backgroundColor: t.card }]}>
          {header(null)}
        </View>
      </FichaSection>
    ) : null;
  }
  const allowed = (type: FollowUpType) => !only || only.includes(type);
  const readable = q.data.readable.filter(allowed);
  const writable = q.data.writable.filter(allowed);
  // Sobre uno mismo (o sin papel para verlos): la sección no existe.
  if (readable.length === 0 && writable.length === 0) return null;

  const items = visibleFollowUps(q.data.items, readable);
  const view = followUpsView(items, madridDay(comunicaNow()), showPrevious);
  const queued = pending.filter(
    (e) =>
      e.kind === 'follow-up' &&
      e.meta.monitorId === monitorId &&
      allowed((e.payload as Omit<FollowUpWrite, 'clientId'>).type),
  );

  return (
    <FichaSection
      title={title}
      right={
        writable.length > 0 && !moments ? (
          <PressableFeedback
            onPress={() => {
              h.tap();
              setWriting(true);
            }}
            accessibilityRole="button"
            style={styles.tapTarget}
          >
            <Text style={[styles.link, { color: t.accentText }]}>
              Escribir un seguimiento
            </Text>
          </PressableFeedback>
        ) : undefined
      }
    >
      <View style={[styles.card, { backgroundColor: t.card }]}>
        {header?.(
          items,
          writable.length > 0 ? () => setWriting(true) : undefined,
        )}
        {queued.map((e) => {
          const body = e.payload as Omit<FollowUpWrite, 'clientId'>;
          return (
            <Item
              key={e.key}
              type={moments ? null : body.type}
              date={body.date}
              text={body.text}
              footer={
                <UploadStatus
                  state={e.status}
                  onRetry={() => void outbox?.retry(e.key)}
                />
              }
            />
          );
        })}
        {view.items.map((f: FollowUp) => (
          <Item
            key={f.id}
            type={moments ? null : f.type}
            date={f.date}
            text={f.text}
            author={f.author}
          />
        ))}
        {view.items.length === 0 && queued.length === 0 ? (
          <Text style={[styles.body, styles.pad, { color: t.textSecondary }]}>
            {view.empty}
          </Text>
        ) : null}
      </View>
      {view.toggle ? (
        <PressableFeedback
          onPress={() => {
            h.toggle();
            setShowPrevious((s) => !s);
          }}
          accessibilityRole="button"
          style={styles.tapTarget}
        >
          <Text style={[styles.link, { color: t.accentText }]}>
            {view.toggle}
          </Text>
        </PressableFeedback>
      ) : null}
      <WriteSheet
        visible={writing}
        monitorId={monitorId}
        writable={writable}
        onClose={() => setWriting(false)}
      />
    </FichaSection>
  );
}

function Item({
  type,
  date,
  text,
  author,
  footer,
}: {
  /** `null`: sin pastilla, si toda la sección es del mismo tipo. */
  type: FollowUpType | null;
  date: string | null;
  text: string;
  author?: string;
  footer?: React.ReactNode;
}) {
  const t = useComunicaTheme();
  const meta = type ? FOLLOW_UP_META[type] : null;
  return (
    <View style={[styles.item, { borderBottomColor: t.separator }]}>
      <View style={styles.itemHead}>
        {meta ? <StatusChip label={meta.label} tone={meta.tone} /> : null}
        <Text style={[styles.small, { color: t.textSecondary }]}>
          {[date ? shortDayMonth(date) : 'Sin fecha', author]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
      <Text style={[styles.body, { color: t.text }]}>{text}</Text>
      {footer}
    </View>
  );
}

function WriteSheet({
  visible,
  monitorId,
  writable,
  onClose,
}: {
  visible: boolean;
  monitorId: string;
  writable: FollowUpType[];
  onClose: () => void;
}) {
  const t = useComunicaTheme();
  const { createFollowUp } = useCoordinationWrites();
  const today = madridDay(comunicaNow());
  const moment = writable.length === 1 && writable[0] === 'accompaniment';
  const [type, setType] = useState<FollowUpType | null>(
    writable.length === 1 ? writable[0] : null,
  );
  const [date, setDate] = useState(today);
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const error = !type
    ? 'Elige el tipo.'
    : !text.trim()
      ? moment
        ? 'Escribe de qué habéis hablado.'
        : 'Escribe qué pasó.'
      : !/^\d{4}-\d{2}-\d{2}$/.test(date)
        ? 'Elige el día.'
        : null;

  const submit = async () => {
    setTried(true);
    if (error || !type) {
      h.error();
      return;
    }
    await createFollowUp(monitorId, { type, date, text: text.trim() });
    h.formSuccess();
    setText('');
    setDate(today);
    setTried(false);
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={moment ? 'Apuntar un momento' : 'Escribir un seguimiento'}
    >
      <View style={styles.form}>
        {writable.length > 1 ? (
          <View accessibilityRole="radiogroup" style={styles.types}>
            {writable.map((w) => {
              const selected = type === w;
              return (
                <PressableFeedback
                  key={w}
                  onPress={() => {
                    h.select();
                    setType(w);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${FOLLOW_UP_META[w].label}. ${FOLLOW_UP_META[w].help}`}
                  style={[
                    styles.type,
                    {
                      borderColor: selected ? t.accentText : t.separator,
                      backgroundColor: selected ? t.backgroundSunken : t.card,
                    },
                  ]}
                >
                  <Text style={[styles.typeLabel, { color: t.text }]}>
                    {FOLLOW_UP_META[w].label}
                  </Text>
                  <Text style={[styles.small, { color: t.textSecondary }]}>
                    {FOLLOW_UP_META[w].help}
                  </Text>
                </PressableFeedback>
              );
            })}
          </View>
        ) : null}
        <DateTimeField
          mode="date"
          label={moment ? 'Día en que hablasteis' : 'Día'}
          value={date}
          onChange={setDate}
        />
        <AppTextField
          value={text}
          onChangeText={setText}
          placeholder={
            moment
              ? 'Cómo está, cómo va su compromiso, cómo le va en su tarea y qué queréis mirar la próxima vez.'
              : 'En dos líneas, para acordarse.'
          }
          accessibilityLabel={moment ? 'De qué habéis hablado' : 'Qué pasó'}
          multiline
          maxLength={FOLLOW_UP_TEXT_MAX}
          accentColor={t.accentText}
          error={tried && !text.trim()}
        />
        {writable.includes('accompaniment') ? (
          <Text style={[styles.small, { color: t.textSecondary }]}>
            {ACCOMPANIMENT_WARNING}
          </Text>
        ) : null}
        {tried && error ? (
          <Text
            style={[styles.small, { color: t.dangerText }]}
            accessibilityRole="alert"
          >
            {error}
          </Text>
        ) : null}
        <AreaPrimaryButton
          label={moment ? 'Guardar el momento' : 'Guardar el seguimiento'}
          onPress={() => void submit()}
          haptic={false}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { ...typography.body },
  small: { ...typography.caption },
  link: { ...typography.button },
  pad: { padding: 16 },
  tapTarget: { minHeight: 44, justifyContent: 'center' },
  card: { borderRadius: radii.lg, overflow: 'hidden' },
  item: {
    padding: 16,
    gap: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  form: { gap: 16, paddingBottom: 16 },
  types: { gap: 8 },
  type: {
    minHeight: 56,
    padding: 12,
    gap: 2,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  typeLabel: { ...typography.body, fontWeight: '600' },
});
