// «Recibir código» por correo o por DNI (plan 02): la vía de quien no tiene
// cuenta de la app, o cuya cuenta no está en Comunica. Un correo que no existe
// SE DICE (como la web desde el 31/10/2026): aviso con el correo tecleado, el
// campo relleno y debajo la salida por el DNI. Por DNI, el código va al correo
// de la ficha y la pantalla siguiente lo enseña tapado.

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import AppTextField from '@/components/ui/AppTextField';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { getComunicaApi } from '@/services/comunica';
import type { CodeChoice } from '@/services/comunica/contract';
import { h } from '@/utils/haptics';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { DniCard, MissNotice, OfficeLink } from './AccessNotices';
import {
  ACCESS_TEXT,
  codeRequestProblem,
  looksLikeDni,
  looksLikeEmail,
} from './copy';
import { putCodeHandoff } from './handoff';

/** Lo que trae el formulario de la cuenta de la app. */
export type FormNotice =
  /** La cuenta de la app no está en Comunica. */
  | { kind: 'account_miss'; email: string }
  /** La cuenta de la app no ha servido: queda el código. */
  | { kind: 'account_failed' }
  | { kind: 'revoked' };

interface Props {
  via: 'email' | 'dni';
  onViaChange: (via: 'email' | 'dni') => void;
  initialEmail: string;
  notice: FormNotice | null;
  /** Hay cuenta de la app: un enlace para volver a entrar con ella. */
  accountEmail: string | null;
  onBackToAccount: () => void;
}

export default function CodeRequestForm({
  via,
  onViaChange,
  initialEmail,
  notice,
  accountEmail,
  onBackToAccount,
}: Props) {
  const t = useComunicaTheme();
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [dni, setDni] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Con el aviso de «ese correo no está»: el correo tecleado (el campo se queda relleno para corregir la errata) y, debajo, la tarjeta del DNI.
  const [missEmail, setMissEmail] = useState<string | null>(null);
  const [office, setOffice] = useState(false);
  const [dniFocus, setDniFocus] = useState(false);
  // Por DNI de alguien sin correo propio, con varios correos en su familia: se pregunta a cuál ANTES de mandar nada.
  const [choices, setChoices] = useState<CodeChoice[] | null>(null);
  // El aviso de la cuenta de la app se va en cuanto se hace algo.
  const [showNotice, setShowNotice] = useState(true);

  const value =
    via === 'email' ? email.trim().toLowerCase() : dni.trim().toUpperCase();
  const valid = via === 'email' ? looksLikeEmail(value) : looksLikeDni(value);

  const clear = () => {
    setError(null);
    setMissEmail(null);
    setOffice(false);
    setShowNotice(false);
  };

  const submit = async (pick?: number) => {
    if (!valid || sending) return;
    setSending(true);
    clear();
    try {
      const body =
        via === 'email'
          ? { email: value }
          : {
              dni: value,
              canChoose: true,
              ...(pick !== undefined ? { pick } : {}),
            };
      const res = await getComunicaApi().requestCode(body);
      if ('choose' in res) {
        // Todavía no se ha mandado nada: la persona elige el correo (tapado).
        setChoices(res.choose);
        return;
      }
      setChoices(null);
      // El correo o el DNI van en memoria, no en la URL (`handoff.ts`).
      router.push({
        pathname: '/comunica/acceso-codigo',
        params: {
          k: putCodeHandoff({ via, value, sentTo: res.sentTo, pick }),
        },
      });
    } catch (e) {
      h.error();
      const problem = codeRequestProblem(e, via);
      // La familia cambió entre las dos peticiones: se vuelve a empezar con el DNI.
      if (choices) setChoices(null);
      if (problem.kind === 'email_miss') {
        setMissEmail(value);
      } else {
        setError(problem.text);
        setOffice(problem.office);
      }
    } finally {
      setSending(false);
    }
  };
  const send = () => void submit();

  const switchVia = (next: 'email' | 'dni', focus: boolean) => {
    clear();
    setChoices(null);
    setDniFocus(focus);
    onViaChange(next);
  };

  const banner =
    showNotice && notice
      ? notice.kind === 'account_miss'
        ? {
            title: ACCESS_TEXT.account.notFound(notice.email),
            body: ACCESS_TEXT.account.notFoundHint,
          }
        : notice.kind === 'account_failed'
          ? { title: ACCESS_TEXT.account.failed, body: null }
          : { title: 'Tu sesión ha terminado. Vuelve a entrar.', body: null }
      : null;

  return (
    <View style={styles.root}>
      <Text
        style={[styles.title, { color: t.text }]}
        accessibilityRole="header"
      >
        {ACCESS_TEXT.title}
      </Text>
      <Text style={[styles.body, { color: t.textSecondary }]}>
        {via === 'email'
          ? ACCESS_TEXT.form.emailBody
          : ACCESS_TEXT.form.dniBody}
      </Text>

      {/* Las dos vías, siempre a la vista: el correo primero. */}
      <SegmentedControl
        options={[
          { value: 'email', label: ACCESS_TEXT.via.email, icon: 'mail' },
          { value: 'dni', label: ACCESS_TEXT.via.dni, icon: 'badge' },
        ]}
        value={via}
        onChange={(v) => switchVia(v, v === 'dni')}
        accentColor={t.accentFill}
        accessibilityLabel="Entrar con"
      />

      {banner ? (
        <View
          style={[styles.banner, { backgroundColor: t.warningSoft }]}
          accessibilityRole="alert"
        >
          <IconSymbol
            name="exclamationmark.triangle.fill"
            size={18}
            color={t.warningIcon}
          />
          <View style={styles.bannerText}>
            <Text style={[styles.bannerTitle, { color: t.warningText }]}>
              {banner.title}
            </Text>
            {banner.body ? (
              <Text style={[styles.hint, { color: t.textSecondary }]}>
                {banner.body}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      {choices ? (
        <MailChoices
          choices={choices}
          busy={sending}
          onPick={(i) => void submit(i)}
          onChange={() => {
            clear();
            setChoices(null);
            setDniFocus(true);
          }}
        />
      ) : (
        <>
          {via === 'email' ? (
            <View style={styles.field}>
              <Text style={[styles.label, { color: t.text }]}>Tu correo</Text>
              <AppTextField
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="nombre@correo.com"
                accessibilityLabel="Tu correo"
                returnKeyType="send"
                onSubmitEditing={send}
                accentColor={t.accentText}
                error={missEmail !== null}
                autoFocus={notice?.kind === 'account_miss'}
              />
            </View>
          ) : (
            <View style={styles.field}>
              <Text style={[styles.label, { color: t.text }]}>
                Tu DNI o NIE
              </Text>
              <AppTextField
                value={dni}
                onChangeText={setDni}
                autoCapitalize="characters"
                autoCorrect={false}
                placeholder="12345678Z"
                accessibilityLabel="Tu DNI o NIE"
                returnKeyType="send"
                onSubmitEditing={send}
                accentColor={t.accentText}
                autoFocus={dniFocus}
              />
            </View>
          )}

          {via === 'email' && missEmail !== null ? (
            <>
              <MissNotice email={missEmail} />
              <DniCard onPress={() => switchVia('dni', true)} />
            </>
          ) : null}
          {error ? (
            <Text
              style={[styles.error, { color: t.warningText }]}
              accessibilityRole="alert"
            >
              {error}
            </Text>
          ) : null}
          {office ? <OfficeLink /> : null}

          <AreaPrimaryButton
            label={ACCESS_TEXT.form.send}
            onPress={send}
            disabled={!valid}
            loading={sending}
          />
        </>
      )}

      {accountEmail && notice?.kind !== 'account_miss' ? (
        <View style={styles.links}>
          <Link
            label={ACCESS_TEXT.account.back(accountEmail)}
            onPress={onBackToAccount}
          />
        </View>
      ) : null}
    </View>
  );
}

/** «¿A qué correo te lo mando?»: un botón por correo de la familia, TAPADO, con el nombre recortado de quien lo lleva. */
function MailChoices({
  choices,
  busy,
  onPick,
  onChange,
}: {
  choices: CodeChoice[];
  busy: boolean;
  onPick: (index: number) => void;
  onChange: () => void;
}) {
  const t = useComunicaTheme();
  const text = ACCESS_TEXT.mailChoice;
  return (
    <View style={styles.root}>
      <Text
        style={[styles.mailTitle, { color: t.text }]}
        accessibilityRole="header"
      >
        {text.title}
      </Text>
      <Text style={[styles.body, { color: t.textSecondary }]}>{text.body}</Text>
      <View style={styles.choices}>
        {choices.map((c, i) => (
          <PressableFeedback
            key={`${c.label}-${i}`}
            onPress={() => {
              h.select();
              onPick(i);
            }}
            isDisabled={busy}
            accessibilityRole="button"
            accessibilityLabel={[c.label, ...c.names].join(', ')}
            style={[
              styles.choice,
              { borderColor: t.accentText, opacity: busy ? 0.6 : 1 },
            ]}
          >
            <Text style={[styles.choiceMail, { color: t.accentText }]}>
              {c.label}
            </Text>
            {c.names.length ? (
              <Text style={[styles.hint, { color: t.textSecondary }]}>
                {c.names.join(', ')}
              </Text>
            ) : null}
          </PressableFeedback>
        ))}
      </View>
      <View style={styles.links}>
        <Link label={text.change} onPress={onChange} />
      </View>
    </View>
  );
}

function Link({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useComunicaTheme();
  return (
    <PressableFeedback
      onPress={() => {
        h.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={styles.link}
    >
      <Text
        style={[styles.linkText, { color: t.accentText }]}
        numberOfLines={1}
        ellipsizeMode="middle"
      >
        {label}
      </Text>
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  root: { gap: 18 },
  title: { ...typography.h1 },
  body: { ...typography.body },
  banner: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderRadius: radii.md,
    alignItems: 'flex-start',
  },
  bannerText: { flex: 1, gap: 4 },
  bannerTitle: { ...typography.subhead, fontWeight: '600' },
  field: { gap: 8 },
  label: { ...typography.subhead, fontWeight: '600' },
  hint: { ...typography.caption },
  error: { ...typography.subhead },
  links: { alignItems: 'center', gap: 4 },
  link: { minHeight: 44, justifyContent: 'center', maxWidth: '100%' },
  linkText: { ...typography.button },
  mailTitle: { ...typography.h2 },
  choices: { gap: 12 },
  choice: {
    minHeight: 64,
    borderWidth: 2,
    borderRadius: radii.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  choiceMail: { ...typography.button },
});
