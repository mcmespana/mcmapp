// El alta corta (plan 14, `single_stic_registrations&action=create&from=stic_events`): apuntarse a una actividad.
//
//   · Arriba el resumen en una tarjeta («Te inscribes a» / «Inscribes a Lucía en», nombre, fechas) y la fila «Ver la actividad»; sin la descripción.
//   · Bloqueos, por este orden: plaza ya cogida → audiencia o plazo → formulario avanzado. Con bloqueo, ni un campo: el resumen, el aviso y «Volver».
//   · Preguntas (un grupo de opciones obligatorio cada una) y las abiertas (texto libre, opcional); con precio, «¿Cómo pagas?» con los medios que
//     dé el servidor y, con domiciliación, el IBAN. Con una cuenta YA guardada, la domiciliación sale elegida con esa cuenta y sin pedir el IBAN;
//     el resto de medios, plegados bajo «Pagar de otra forma» (01/12/2026). Al final, las abiertas y «Comentarios» juntas en una tarjeta (`AnswersSection`).
//   · «Apuntarme» / «Apuntar a Lucía»: si falta algo no se envía (error en su campo y `h.error`). Directo, con conexión, sin cola: el IBAN solo vive aquí.
//   · Al aplicarse, a la ficha nueva con «Listo: …»; con tarjeta, además el pago.
//   · Evento de SÍ / NO (06/12/2026, `form.yesNo`): el botón es «Sí, vamos» (el alta de siempre, con su pago) y debajo «No podemos ir», que anota
//     el no sin cobro y vuelve. Si ya dijo que no, se recuerda arriba y solo queda el «sí» (se aprovecha esa inscripción).

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import EmptyState from '@/components/ui/EmptyState';
import type { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { useToast } from '@/contexts/AppToastContext';
import { isComunicaApiError } from '@/services/comunica/client';
import type { SignupForm } from '@/services/comunica/contract';
import {
  useDeclineEvent,
  useOpenAdvancedForm,
  useSignUp,
  useSignupForm,
} from '@/hooks/comunica/useRegistrations';
import { useActiveProfile } from '@/hooks/comunica/useActiveProfile';
import { usePayLink } from '@/hooks/comunica/usePayLink';
import { dateRangeText } from '@/utils/comunica/recordDates';
import { firstNameOf } from '@/utils/comunica/profiles';
import { formatIban } from '@/utils/comunica/iban';
import {
  buildSignup,
  firstErrorField,
  initialDraft,
  needsPayment,
  questionTitle,
  signupErrors,
  usesSavedAccount,
  type SignupDraft,
  type SignupErrors,
} from '@/utils/comunica/signupForm';
import { euro } from '@/utils/comunica/paymentLine';
import { SIGNUP_ERROR } from '@/utils/comunica/registrationNotes';
import { h } from '@/utils/haptics';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import AreaScreen from '../comun/AreaScreen';
import { AreaSkeleton, isNetwork } from '../comun/AreaState';
import BottomActionBar from '../comun/BottomActionBar';
import { confirmAction } from '../comun/confirm';
import DateCapsule from '../comun/DateCapsule';
import NavRow from '../comun/NavRow';
import Section from '../comun/Section';
import RecordNote from '../comun/record/RecordNote';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { TextFormField } from '../comun/form/FormField';
import FormSection from '../comun/form/FormSection';
import { AnswersSection, ChoiceGroup } from './parts';

type IconName = React.ComponentProps<typeof IconSymbol>['name'];
const METHOD_ICONS: Partial<Record<string, IconName>> = {
  card: 'creditcard',
  bizum: 'iphone',
  transfer: 'paperplane.fill',
  transfer_received: 'paperplane.fill',
  direct_debit: 'house',
};

export const SIGNUP_NEEDS_CONNECTION = 'Necesitas conexión para apuntarte';

export default function SignupScreen({ eventId }: { eventId: string }) {
  const t = useComunicaTheme();
  const router = useRouter();
  const { active, isSelf } = useActiveProfile();
  const q = useSignupForm(active?.id, eventId);
  const colors = {
    accentColor: t.accentText,
    titleColor: t.text,
    subtitleColor: t.textSecondary,
  };
  if (
    isComunicaApiError(q.error) &&
    ['forbidden', 'not_found'].includes(q.error.code)
  ) {
    return (
      <AreaScreen>
        <EmptyState
          icon="lock"
          title="Esta actividad ya no está disponible"
          actionLabel="Ver eventos"
          onAction={() => router.replace('/comunica/actividades' as never)}
          {...colors}
        />
      </AreaScreen>
    );
  }
  if (!q.data) {
    return (
      <AreaScreen
        profileBar={{ scope: 'shared', section: 'events' }}
        onRefresh={() => q.refetch()}
      >
        {q.error ? (
          <EmptyState
            icon={isNetwork(q.error) ? 'wifi-off' : 'error-outline'}
            title={
              isNetwork(q.error)
                ? SIGNUP_NEEDS_CONNECTION
                : 'No se ha podido cargar'
            }
            actionLabel="Reintentar"
            onAction={() => void q.refetch()}
            {...colors}
          />
        ) : (
          <AreaSkeleton kind="cards" />
        )}
      </AreaScreen>
    );
  }
  const childName =
    !isSelf && active && firstNameOf(active) ? firstNameOf(active) : null;
  return (
    <Form
      // Lo escrito para un hijo no pasa al otro al cambiar de persona.
      key={active!.id}
      pid={active!.id}
      eventId={eventId}
      form={q.data}
      childName={childName}
      offline={isNetwork(q.error)}
      refetch={() => q.refetch()}
    />
  );
}

/**
 * La cabecera: UNA tarjeta con la fecha en cápsula, «Inscribes a Carla en», el nombre y cuándo, y una fila «Ver la actividad».
 * Sin la descripción (21/12/2026): venía del cuerpo de la web en texto plano, repetía nombre y plazo y se cortaba a media frase;
 * el detalle completo está a un toque.
 */
function Summary({
  form,
  childName,
  onSee,
}: {
  form: SignupForm;
  childName: string | null;
  onSee: () => void;
}) {
  const t = useComunicaTheme();
  const dates = dateRangeText(form.event.startDate, form.event.endDate);
  return (
    <Section>
      <View style={styles.summary}>
        {form.event.startDate ? (
          <DateCapsule day={form.event.startDate} />
        ) : null}
        <View style={styles.summaryText}>
          <Text style={[styles.kicker, { color: t.textSecondary }]}>
            {childName ? `Inscribes a ${childName} en` : 'Te inscribes a'}
          </Text>
          <Text
            accessibilityRole="header"
            style={[styles.name, { color: t.text }]}
          >
            {form.event.name}
          </Text>
          {dates ? (
            <Text style={[styles.dates, { color: t.textSecondary }]}>
              {dates}
            </Text>
          ) : null}
        </View>
      </View>
      <NavRow
        icon="info.circle"
        title="Ver la actividad"
        subtitle="Horarios, lugar y toda la información"
        onPress={onSee}
      />
    </Section>
  );
}

function Form({
  pid,
  eventId,
  form,
  childName,
  offline,
  refetch,
}: {
  pid: string;
  eventId: string;
  form: SignupForm;
  childName: string | null;
  offline: boolean;
  refetch: () => Promise<unknown>;
}) {
  const t = useComunicaTheme();
  const router = useRouter();
  const { submit, sending } = useSignUp(pid);
  const { decline, declining } = useDeclineEvent(pid, eventId);
  const { toast } = useToast();
  const openAdvanced = useOpenAdvancedForm(pid);
  const { pay } = usePayLink();
  const [draft, setDraft] = useState<SignupDraft>(() => initialDraft(form));
  // Con la cuenta guardada, los demás medios van plegados: la domiciliación es lo normal y no hay que pensar.
  const saved = usesSavedAccount(form) ? form.savedAccount : null;
  const [otherMethods, setOtherMethods] = useState(false);
  const [shown, setShown] = useState<SignupErrors>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [advancedError, setAdvancedError] = useState(false);
  const seeEvent = () =>
    router.push({
      pathname: '/comunica/actividades/[eventId]',
      params: { eventId },
    } as never);
  const set = (patch: Partial<SignupDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setFailed(null);
  };
  const blocked = form.blocked;
  const pays = needsPayment(form);
  const yesNo = form.yesNo;
  const declinedNote = yesNo?.declined ? (
    <RecordNote
      title={
        childName
          ? `Anotado: ${childName} no puede venir`
          : 'Anotado: no puedes venir'
      }
      text={
        blocked
          ? 'Gracias por avisar.'
          : 'Si cambia, contesta que sí aquí abajo mientras esté abierto el plazo.'
      }
    />
  ) : null;

  // ── Con bloqueo, ni un campo ──
  if (blocked) {
    return (
      <AreaScreen
        footer={
          blocked.reason === 'advanced_form' ? (
            <PrimaryFooter
              label="Ir al formulario de inscripción"
              onPress={async () => {
                const r = await openAdvanced(eventId);
                if (r !== 'opened') setAdvancedError(true);
              }}
            />
          ) : undefined
        }
      >
        <Stack.Screen options={{ title: 'Inscripción' }} />
        <Summary form={form} childName={childName} onSee={seeEvent} />
        {declinedNote}
        {blocked.reason === 'already_registered' ? (
          <RecordNote
            tone="ok"
            title={
              childName
                ? `${childName} ya tiene su plaza`
                : 'Ya tienes tu plaza'
            }
            text={
              childName
                ? `${childName} ya tiene una inscripción activa para esta actividad. No hace falta repetirla.`
                : 'Ya tienes una inscripción activa para esta actividad. No hace falta repetirla.'
            }
          />
        ) : blocked.reason === 'advanced_form' ? (
          <RecordNote
            title="Esta actividad tiene su propio formulario"
            text="La inscripción se hace en el formulario de la actividad, que pide algún dato más. Te lo abrimos con tus datos ya puestos."
          />
        ) : (
          <RecordNote
            tone="warn"
            title={blocked.title}
            text={blocked.message}
          />
        )}
        {advancedError ? (
          <RecordNote
            tone="warn"
            text="No hemos podido abrir el formulario. Inténtalo otra vez en un rato."
          />
        ) : null}
        <BackLink
          registrationId={
            blocked.reason === 'already_registered'
              ? blocked.registrationId
              : null
          }
        />
      </AreaScreen>
    );
  }

  const onSend = async () => {
    const e = signupErrors(form, draft);
    setShown(e);
    if (firstErrorField(e)) {
      h.error();
      return;
    }
    if (offline) return;
    setFailed(null);
    try {
      const r = await submit((clientId) =>
        buildSignup(form, draft, clientId, eventId),
      );
      h.formSuccess();
      router.replace({
        pathname: '/comunica/inscripciones/[registrationId]',
        params: {
          registrationId: r.registrationId,
          note: r.payment === 'error' ? 'payment_error' : 'signed',
        },
      } as never);
      // Con tarjeta, además el pago (plan 15): al volver atrás se cae en la inscripción.
      if (draft.method === 'card' && r.payment === 'noted')
        pay({ paymentId: r.cardPaymentId, registrationId: r.registrationId });
    } catch (e2) {
      h.error();
      if (isComunicaApiError(e2)) {
        if (
          e2.code === 'validation' &&
          (e2.reason === 'answers' || e2.reason === 'payment')
        ) {
          setShown(
            e2.reason === 'answers'
              ? { answers: e2.message }
              : { payment: e2.message },
          );
          return;
        }
        if (e2.code === 'conflict' || e2.code === 'forbidden') {
          // El servidor es el guard: se vuelve a mirar y sale su bloqueo.
          await refetch();
          return;
        }
      }
      setFailed(SIGNUP_ERROR);
    }
  };

  const onDecline = async () => {
    const ok = await confirmAction(
      childName ? `¿${childName} no puede venir?` : '¿No puedes venir?',
      'Lo anotamos sin cobrar nada. Si cambia, podrás decir que sí mientras esté abierto el plazo.',
      'No podemos ir',
      false,
      'Volver',
    );
    if (!ok) return;
    setFailed(null);
    try {
      await decline();
      h.formSuccess();
      toast.show({ variant: 'success', label: 'Anotado. Gracias por avisar.' });
      router.back();
    } catch (e2) {
      h.error();
      if (
        isComunicaApiError(e2) &&
        (e2.code === 'conflict' || e2.code === 'forbidden')
      ) {
        await refetch();
        return;
      }
      setFailed(
        isNetwork(e2)
          ? SIGNUP_NEEDS_CONNECTION
          : 'No se ha podido guardar tu respuesta. Inténtalo de nuevo.',
      );
    }
  };

  const label = yesNo
    ? childName
      ? `Sí, va ${childName}`
      : 'Sí, vamos'
    : childName
      ? `Apuntar a ${childName}`
      : 'Apuntarme';
  return (
    <AreaScreen
      profileBar={{ scope: 'shared', section: 'events' }}
      onRefresh={refetch}
      footer={
        <PrimaryFooter
          label={label}
          onPress={() => void onSend()}
          note={offline ? SIGNUP_NEEDS_CONNECTION : undefined}
          disabled={offline || declining}
          loading={sending}
          secondary={
            yesNo && !yesNo.declined
              ? {
                  label: declining ? 'Guardando…' : 'No podemos ir',
                  onPress: () => void onDecline(),
                  disabled: offline || sending || declining,
                }
              : undefined
          }
        />
      }
    >
      <Stack.Screen options={{ title: yesNo ? 'Respuesta' : 'Inscripción' }} />
      <Summary form={form} childName={childName} onSee={seeEvent} />
      {declinedNote}

      {form.questions.map((q, i) => (
        <ChoiceGroup
          key={q.n}
          title={questionTitle(q, form.questions.length)}
          options={q.options.map((o, k) => ({ value: k + 1, label: o }))}
          value={draft.answers[q.n]}
          onChange={(v) => {
            set({ answers: { ...draft.answers, [q.n]: v } });
            setShown((s) => ({ ...s, answers: undefined }));
          }}
          error={i === form.questions.length - 1 ? shown.answers : undefined}
        />
      ))}

      {pays ? (
        <View style={styles.pay}>
          <View style={styles.payHead}>
            <Text
              accessibilityRole="header"
              style={[styles.payTitle, { color: t.text }]}
            >
              ¿Cómo pagas?
            </Text>
            <Text style={[styles.price, { color: t.text }]}>
              {euro(form.price!)}
            </Text>
          </View>
          <ChoiceGroup
            title="¿Cómo pagas?"
            showTitle={false}
            options={form.paymentMethods
              .filter(
                (m) =>
                  !saved ||
                  otherMethods ||
                  m.key === 'direct_debit' ||
                  m.key === draft.method,
              )
              .map((m) => ({
                value: m.key,
                label: m.label,
                icon: METHOD_ICONS[m.key] ?? 'creditcard',
                note:
                  m.key === 'card'
                    ? 'Pago online'
                    : m.key === 'direct_debit' && saved
                      ? [`Cuenta ${saved.masked}`, saved.holder]
                          .filter(Boolean)
                          .join(' · ')
                      : undefined,
              }))}
            value={draft.method}
            onChange={(v) => {
              set({ method: v });
              setShown((s) => ({ ...s, payment: undefined }));
            }}
            error={shown.payment}
          />
          {saved && !otherMethods && form.paymentMethods.length > 1 ? (
            <Text
              accessibilityRole="button"
              onPress={() => setOtherMethods(true)}
              style={[styles.link, { color: t.accentText }]}
            >
              Pagar de otra forma
            </Text>
          ) : null}
          {saved && draft.method === 'direct_debit' ? (
            <Text
              accessibilityRole="button"
              onPress={() => router.push('/comunica/pagos/forma' as never)}
              style={[styles.link, { color: t.accentText }]}
            >
              Cambiar la cuenta
            </Text>
          ) : null}
          {draft.method === 'direct_debit' && !saved ? (
            <FormSection title="Domiciliación">
              <TextFormField
                label="IBAN"
                value={formatIban(draft.iban)}
                onChangeText={(v) => set({ iban: v })}
                onBlur={() => setShown(signupErrors(form, draft))}
                error={shown.iban}
                autoCapitalize="characters"
                autoCorrect={false}
                autoComplete="off"
                textContentType="none"
                importantForAutofill="no"
                maxLength={42}
              />
            </FormSection>
          ) : null}
        </View>
      ) : null}

      <AnswersSection
        textQuestions={form.textQuestions}
        texts={draft.texts}
        onText={(n, v) => set({ texts: { ...draft.texts, [n]: v } })}
        comments={draft.comments}
        onComments={(v) => set({ comments: v })}
      />

      {failed ? <RecordNote tone="danger" text={failed} /> : null}
    </AreaScreen>
  );
}

/** La única acción principal de la pantalla, pegada abajo (con su nota encima si la hay). */
function PrimaryFooter({
  label,
  onPress,
  note,
  disabled,
  loading,
  secondary,
}: {
  label: string;
  onPress: () => void;
  note?: string;
  disabled?: boolean;
  loading?: boolean;
  /** Una segunda acción, en texto debajo del botón (el «No podemos ir» de un sí / no). */
  secondary?: { label: string; onPress: () => void; disabled?: boolean };
}) {
  const t = useComunicaTheme();
  return (
    <BottomActionBar>
      {note ? (
        <Text style={[styles.note, { color: t.textSecondary }]}>{note}</Text>
      ) : null}
      <AreaPrimaryButton
        label={label}
        onPress={onPress}
        disabled={disabled}
        loading={loading}
        haptic
      />
      {secondary ? (
        <PressableFeedback
          onPress={secondary.onPress}
          isDisabled={secondary.disabled}
          accessibilityRole="button"
          accessibilityLabel={secondary.label}
          style={styles.secondary}
        >
          <Text style={[styles.secondaryLabel, { color: t.accentText }]}>
            {secondary.label}
          </Text>
        </PressableFeedback>
      ) : null}
    </BottomActionBar>
  );
}

function BackLink({ registrationId }: { registrationId: string | null }) {
  const t = useComunicaTheme();
  const router = useRouter();
  return (
    <View style={styles.back}>
      {registrationId ? (
        <Text
          accessibilityRole="link"
          onPress={() =>
            router.replace({
              pathname: '/comunica/inscripciones/[registrationId]',
              params: { registrationId },
            } as never)
          }
          style={[styles.link, { color: t.accentText }]}
        >
          Ver la inscripción
        </Text>
      ) : null}
      <Text
        accessibilityRole="link"
        onPress={() => router.back()}
        style={[styles.link, { color: t.accentText }]}
      >
        Volver
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  summaryText: { flex: 1, gap: 2 },
  kicker: { ...typography.subhead },
  name: { ...typography.h2 },
  dates: { ...typography.subhead },
  link: { ...typography.button, minHeight: 44, textAlignVertical: 'center' },
  pay: { gap: 12 },
  payHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  payTitle: { ...typography.title },
  price: { ...typography.title, fontVariant: ['tabular-nums'] },
  note: { ...typography.caption, textAlign: 'center' },
  back: { gap: 4 },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  secondaryLabel: { ...typography.button },
});
