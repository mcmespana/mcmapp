// components/comunica/coordinacion/SessionPlanDetailScreen.tsx
//
// Una sesión mandada (coordinación): qué se mandó a quién y QUIÉN LA HA
// LEÍDO (sin leer arriba; «la ha abierto» si solo la ha abierto; «sin la
// app» si no le pudo llegar el aviso). Acciones: recordar a quien no la ha
// leído (una vez cada 10 minutos), corregirla y retirarla.

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import AppTextField from '@/components/ui/AppTextField';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { comunicaNow } from '@/services/comunica';
import {
  PLAN_MESSAGE_MAX,
  type PlanReader,
  type SessionPlanDetail,
} from '@/services/comunica/contract';
import {
  useSessionPlan,
  useSessionPlanActions,
} from '@/hooks/comunica/sessionPlans';
import { useClientId } from '@/hooks/comunica/useClientId';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import { madridDay, madridTime } from '@/utils/comunica/madrid';
import {
  dayLabel,
  docsText,
  longDay,
  nextText,
  NUDGE_TEXTS,
} from '@/utils/comunica/sessionPlans';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import AreaScreen from '../comun/AreaScreen';
import AreaState from '../comun/AreaState';
import NavRow from '../comun/NavRow';
import PersonRow from '../comun/PersonRow';
import Section from '../comun/Section';
import StatusChip from '../comun/StatusChip';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import ScheduleTimeline from '../sesion/ScheduleTimeline';
import { memberAsPerson } from '../pasar-lista/RollRow';
import { FORBIDDEN_COORDINATION } from './MonitorsRollScreen';
import { planStatusKicker, readText } from './SessionPlansScreen';

export default function SessionPlanDetailScreen({
  planId,
  notice,
}: {
  planId: string;
  /** Lo que dijo el servidor al mandarla («Enviada a 12 monitores»). */
  notice?: string;
}) {
  const q = useSessionPlan(planId);
  return (
    <>
      <Stack.Screen options={{ title: 'Sesión' }} />
      <AreaState
        screen
        skeleton={{ kind: 'sections', lead: [64] }}
        query={q}
        forbidden={FORBIDDEN_COORDINATION}
      >
        {(plan) => (
          <Detail plan={plan} notice={notice} refetch={() => q.refetch()} />
        )}
      </AreaState>
    </>
  );
}

function readerLine(r: PlanReader, today: string): string {
  // Quien va suelto («Y también a») y no lleva ninguno de los grupos.
  const groups = r.groups.length
    ? r.groups.join(', ')
    : r.extra
      ? 'Añadido a mano'
      : '';
  const state = r.readAt
    ? `leída ${dayLabel(madridDay(new Date(r.readAt)), today)} a las ${madridTime(r.readAt)}`
    : r.seenAt
      ? 'la ha abierto'
      : r.reachable
        ? 'sin abrir'
        : 'sin la app: no le llega el aviso';
  return [groups, state].filter(Boolean).join(' · ');
}

function Detail({
  plan,
  notice,
  refetch,
}: {
  plan: SessionPlanDetail;
  notice?: string;
  refetch: () => Promise<unknown>;
}) {
  const t = useComunicaTheme();
  const router = useRouter();
  const actions = useSessionPlanActions();
  const [nudging, setNudging] = useState(false);
  const [info, setInfo] = useState<string | null>(notice ?? null);
  const now = comunicaNow();
  const today = madridDay(now);
  const unread = plan.readers.filter((r) => !r.readAt);
  const read = plan.readers.filter((r) => r.readAt);
  const active = plan.status !== 'withdrawn';
  const canNudge = plan.status === 'sent' && unread.length > 0;

  const withdraw = async () => {
    const ok = await confirmAsync({
      title: 'Retirar la sesión',
      message:
        'Los monitores dejarán de verla y no saldrá ningún aviso más. No se puede deshacer.',
      confirmLabel: 'Retirar',
      destructive: true,
    });
    if (!ok) return;
    try {
      await actions.withdraw(plan.id);
      h.formSuccess();
      setInfo('Retirada. Ya no la ven.');
    } catch (e) {
      logger.warn('[comunica] retirar la sesión', e);
      h.error();
      setInfo('No se ha podido retirar. Comprueba la conexión.');
    }
  };

  return (
    <AreaScreen onRefresh={refetch}>
      <View style={styles.head}>
        <View style={styles.headLine}>
          <Text style={[styles.day, { color: t.textSecondary }]}>
            {longDay(plan.date)}
          </Text>
          <StatusChip {...planStatusKicker(plan)} />
        </View>
        <Text
          style={[styles.title, { color: t.text }]}
          accessibilityRole="header"
        >
          {plan.title}
        </Text>
        <Text style={[styles.sub, { color: t.textSecondary }]}>
          {plan.status === 'scheduled'
            ? `Sale ${dayLabel(plan.notice.day ?? plan.date, today)} a las 9:00 · ${plan.monitors} monitores`
            : readText(plan)}
        </Text>
      </View>

      {info ? (
        <View
          style={[styles.notice, { backgroundColor: t.card }]}
          accessibilityRole="alert"
        >
          <IconSymbol name="info.circle" size={16} color={t.accentText} />
          <Text style={[styles.noticeText, { color: t.text }]}>{info}</Text>
        </View>
      ) : null}

      {canNudge ? (
        <AreaPrimaryButton
          label={`Recordárselo a ${unread.length === 1 ? '1 monitor' : `${unread.length} monitores`}`}
          icon="bell.fill"
          onPress={() => setNudging(true)}
        />
      ) : null}

      {unread.length ? (
        <Section title={`Sin leer · ${unread.length}`} warning>
          {unread.map((r) => (
            <PersonRow
              key={r.personId}
              person={memberAsPerson({ ...r, id: r.personId })}
              avatarTone="accent"
              subtitle={readerLine(r, today)}
            />
          ))}
        </Section>
      ) : null}
      {read.length ? (
        <Section title={`Leída · ${read.length}`}>
          {read.map((r) => (
            <PersonRow
              key={r.personId}
              person={memberAsPerson({ ...r, id: r.personId })}
              avatarTone="accent"
              subtitle={readerLine(r, today)}
              right={
                <IconSymbol
                  name="checkmark.circle.fill"
                  size={20}
                  color={t.accentText}
                />
              }
            />
          ))}
        </Section>
      ) : null}

      <Section title="Lo que se ha mandado">
        {plan.parts.map((p) => (
          <View key={p.id} style={styles.part}>
            <Text style={[styles.partLabel, { color: t.text }]}>
              Para {p.label}
            </Text>
            <Text style={[styles.sub, { color: t.textSecondary }]}>
              {[p.title, docsText(p.docs.length)].filter(Boolean).join(' · ')}
            </Text>
          </View>
        ))}
      </Section>

      <Section title="Horario de la tarde">
        <ScheduleTimeline
          date={plan.date}
          schedule={plan.schedule}
          now={now.getTime()}
        />
      </Section>

      {active ? (
        <Section>
          <NavRow
            icon="square.and.pencil"
            title="Corregir la sesión"
            subtitle="Cambiar la actividad, los documentos o el horario"
            onPress={() =>
              router.push({
                pathname: '/comunica/coordinacion/nueva-sesion',
                params: { planId: plan.id },
              })
            }
          />
          <NavRow
            icon="trash"
            title="Retirarla"
            subtitle="Los monitores dejan de verla"
            onPress={() => void withdraw()}
          />
        </Section>
      ) : null}

      <NudgeSheet
        visible={nudging}
        planId={plan.id}
        onClose={() => setNudging(false)}
        onSent={(text) => {
          setNudging(false);
          setInfo(text);
        }}
      />
    </AreaScreen>
  );
}

function NudgeSheet({
  visible,
  planId,
  onClose,
  onSent,
}: {
  visible: boolean;
  planId: string;
  onClose: () => void;
  onSent: (text: string) => void;
}) {
  const t = useComunicaTheme();
  const actions = useSessionPlanActions();
  const [message, setMessage] = useState(NUDGE_TEXTS[0]!);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clientId = useClientId();

  const send = async () => {
    const text = message.replace(/\s+/g, ' ').trim();
    if (!text) return;
    setSending(true);
    setError(null);
    try {
      const r = await actions.nudge(planId, {
        clientId: clientId.get([planId, text]),
        message: text,
      });
      clientId.done();
      h.formSuccess();
      onSent(
        r.recent
          ? 'Ya se lo recordaste hace un momento: espera unos minutos.'
          : `Recordado a ${r.monitors} ${r.monitors === 1 ? 'monitor' : 'monitores'}${r.reached < r.monitors ? ` (a ${r.monitors - r.reached} no les llega: no tienen la app)` : ''}.`,
      );
    } catch (e) {
      logger.warn('[comunica] recordar la sesión', e);
      h.error();
      setError('No se ha podido enviar. Comprueba la conexión.');
    } finally {
      setSending(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Recordar la sesión">
      <View style={styles.form}>
        <Text style={[styles.body, { color: t.textSecondary }]}>
          Les llega un aviso a los que aún no la han leído.
        </Text>
        <AppTextField
          value={message}
          onChangeText={setMessage}
          multiline
          maxLength={PLAN_MESSAGE_MAX}
          accessibilityLabel="Texto del recordatorio"
          accentColor={t.accentText}
        />
        <PressableFeedback
          onPress={() => {
            h.tap();
            setMessage((m) => nextText(NUDGE_TEXTS, m));
          }}
          accessibilityRole="button"
          style={styles.inline}
        >
          <IconSymbol name="arrow.clockwise" size={18} color={t.accentText} />
          <Text style={[styles.link, { color: t.accentText }]}>Otro texto</Text>
        </PressableFeedback>
        {error ? (
          <Text style={[styles.sub, { color: t.dangerText }]}>{error}</Text>
        ) : null}
        <PressableFeedback
          onPress={() => void send()}
          isDisabled={sending || !message.trim()}
          accessibilityRole="button"
          style={[styles.send, { backgroundColor: t.accentFill }]}
        >
          <Text style={[styles.sendText, { color: t.onAccent }]}>
            {sending ? 'Enviando…' : 'Enviar el recordatorio'}
          </Text>
        </PressableFeedback>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  head: { gap: 6, paddingHorizontal: 4 },
  headLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  day: { ...typography.subhead, flexShrink: 1 },
  title: { ...typography.h2 },
  sub: { ...typography.subhead },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: radii.md,
  },
  noticeText: { ...typography.body, flex: 1 },
  part: { padding: 16, gap: 4 },
  partLabel: { ...typography.body, fontWeight: '600' },
  form: { gap: 16, paddingBottom: 16 },
  body: { ...typography.body },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  link: { ...typography.button },
  send: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
  },
  sendText: { ...typography.button },
});
