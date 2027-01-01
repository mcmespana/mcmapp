// «Forma de pago» (12/12/2026, `GET` y `PUT /v1/profiles/:pid/payment-method`): cómo paga quien ha entrado y a qué cuenta se le domicilia.
//
//   · Es DE QUIEN PAGA: viendo a un hijo se cambia igual la de quien ha entrado, y se dice («Es tu forma de pago, también para lo de Lucía»).
//   · Con domiciliación: la cuenta guardada, tapada, con «Cambiar la cuenta»; el IBAN nuevo se comprueba al salir del campo (módulo 97). Con un IBAN
//     escrito, el servidor lleva la cuenta nueva SOLO a lo que aún no se ha cobrado.
//   · Directo, con conexión y sin cola: el IBAN escrito solo vive en el estado de esta pantalla y se borra al guardar.

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import EmptyState from '@/components/ui/EmptyState';
import type { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { useToast } from '@/contexts/AppToastContext';
import { useActiveProfile } from '@/hooks/comunica/useActiveProfile';
import { usePayAccount, useSavePayAccount } from '@/hooks/comunica/usePayments';
import { isComunicaApiError } from '@/services/comunica/client';
import type { PayAccount, PayAccountKind } from '@/services/comunica/contract';
import { formatIban } from '@/utils/comunica/iban';
import {
  buildPayAccount,
  hasErrors,
  initialPayAccountDraft,
  PAY_ACCOUNT_TEXT,
  payAccountDirty,
  payAccountErrors,
  savedMessage,
  type PayAccountDraft,
  type PayAccountErrors,
} from '@/utils/comunica/payAccount';
import { h } from '@/utils/haptics';
import AreaPrimaryButton from '../comun/AreaPrimaryButton';
import AreaScreen from '../comun/AreaScreen';
import { AreaSkeleton, isNetwork } from '../comun/AreaState';
import BottomActionBar from '../comun/BottomActionBar';
import RecordNote from '../comun/record/RecordNote';
import { TextFormField } from '../comun/form/FormField';
import FormSection from '../comun/form/FormSection';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { ChoiceGroup } from '../inscripciones/parts';

type IconName = React.ComponentProps<typeof IconSymbol>['name'];
const KIND_ICONS: Record<PayAccountKind, IconName> = {
  domiciliacion: 'house',
  transferencia: 'paperplane.fill',
  bizum: 'iphone',
};

export const PAY_ACCOUNT_NEEDS_CONNECTION =
  'Necesitas conexión para ver tu forma de pago';

export default function PayAccountScreen() {
  const t = useComunicaTheme();
  const { active } = useActiveProfile();
  const q = usePayAccount(active?.id);
  if (!q.data || !active) {
    return (
      <AreaScreen onRefresh={() => q.refetch()}>
        {q.error ? (
          <EmptyState
            icon={isNetwork(q.error) ? 'wifi-off' : 'error-outline'}
            title={
              isNetwork(q.error)
                ? PAY_ACCOUNT_NEEDS_CONNECTION
                : 'No se ha podido cargar'
            }
            actionLabel="Reintentar"
            onAction={() => void q.refetch()}
            accentColor={t.accentText}
            titleColor={t.text}
            subtitleColor={t.textSecondary}
          />
        ) : (
          <AreaSkeleton kind="sections" lead={[38]} />
        )}
      </AreaScreen>
    );
  }
  return <Form pid={active.id} account={q.data} refetch={() => q.refetch()} />;
}

function Form({
  pid,
  account,
  refetch,
}: {
  pid: string;
  account: PayAccount;
  refetch: () => Promise<unknown>;
}) {
  const t = useComunicaTheme();
  const { save, saving } = useSavePayAccount(pid);
  const { toast } = useToast();
  const [draft, setDraft] = useState<PayAccountDraft>(() =>
    initialPayAccountDraft(account),
  );
  // Sin cuenta guardada se pide el IBAN de entrada; con ella, solo si se quiere cambiar.
  const [changing, setChanging] = useState(!account.ibanMasked);
  const [shown, setShown] = useState<PayAccountErrors>({});
  const [note, setNote] = useState<{
    tone: 'ok' | 'warn' | 'danger';
    text: string;
  } | null>(null);

  const set = (p: Partial<PayAccountDraft>) => {
    setDraft((d) => ({ ...d, ...p }));
    setNote(null);
  };
  const dirty = payAccountDirty(account, draft);

  const submit = async () => {
    const errors = payAccountErrors(account, draft);
    setShown(errors);
    if (hasErrors(errors)) {
      h.error();
      return;
    }
    try {
      const r = await save(buildPayAccount(draft));
      h.formSuccess();
      // Lo releído manda: el IBAN escrito se borra y se enseña la cuenta guardada, tapada.
      setDraft(initialPayAccountDraft(r.current));
      setChanging(!r.current.ibanMasked);
      const m = savedMessage(r);
      toast.show({
        variant: m.tone === 'ok' ? 'success' : 'warning',
        label: m.tone === 'ok' ? 'Forma de pago guardada' : 'Guardado a medias',
      });
      setNote(m);
    } catch (e) {
      h.error();
      if (isComunicaApiError(e) && e.reason === 'invalid_iban')
        setShown({ iban: PAY_ACCOUNT_TEXT.badIban });
      else if (isComunicaApiError(e) && e.reason === 'invalid_holder')
        setShown({ holder: PAY_ACCOUNT_TEXT.noHolder });
      else
        setNote({
          tone: 'danger',
          text: isNetwork(e)
            ? 'No hay conexión. Prueba de nuevo cuando la tengas.'
            : 'No se ha podido guardar. Prueba de nuevo en un rato.',
        });
    }
  };

  const direct = draft.kind === 'domiciliacion';
  return (
    <AreaScreen
      profileBar={{ scope: 'shared', section: 'payments' }}
      onRefresh={refetch}
      footer={
        <BottomActionBar>
          <AreaPrimaryButton
            label="Guardar"
            onPress={() => void submit()}
            disabled={!dirty || saving}
            loading={saving}
            haptic
          />
        </BottomActionBar>
      }
    >
      <Text style={[styles.lead, { color: t.textSecondary }]}>
        {account.forName
          ? `Es tu forma de pago: la misma para lo tuyo y para lo de ${account.forName}.`
          : 'Cómo pagas las cuotas y actividades, y a qué cuenta se domicilian los recibos.'}
      </Text>

      <ChoiceGroup
        title="¿Cómo quieres pagar?"
        options={account.options.map((o) => ({
          value: o.kind,
          label: o.label,
          icon: KIND_ICONS[o.kind],
        }))}
        value={draft.kind}
        onChange={(v) => {
          set({ kind: v });
          setShown({});
        }}
        error={shown.kind}
      />

      {direct ? (
        <FormSection
          title="Cuenta para domiciliar"
          footer="La cuenta nueva se usará en los recibos que aún no se han cobrado. Lo que ya está en camino al banco se cobra en la anterior."
        >
          {account.ibanMasked && !changing ? (
            <View style={styles.saved}>
              <Text style={[styles.savedLabel, { color: t.textSecondary }]}>
                Cuenta guardada
              </Text>
              <Text
                style={[styles.savedValue, { color: t.text }]}
                accessibilityLabel={`Cuenta guardada que acaba en ${account.ibanMasked.slice(-4)}`}
              >
                {account.ibanMasked}
              </Text>
              <Text
                accessibilityRole="button"
                onPress={() => setChanging(true)}
                style={[styles.link, { color: t.accentText }]}
              >
                Cambiar la cuenta
              </Text>
            </View>
          ) : (
            <TextFormField
              label={account.ibanMasked ? 'IBAN nuevo' : 'IBAN'}
              hint={
                account.ibanMasked ? `Ahora: ${account.ibanMasked}` : undefined
              }
              value={formatIban(draft.iban)}
              onChangeText={(v) => set({ iban: v })}
              onBlur={() =>
                setShown((s) => ({
                  ...s,
                  iban: payAccountErrors(account, draft).iban,
                }))
              }
              error={shown.iban}
              placeholder="ES00 0000 0000 0000 0000 0000"
              autoCapitalize="characters"
              autoCorrect={false}
              autoComplete="off"
              textContentType="none"
              importantForAutofill="no"
              maxLength={42}
            />
          )}
          <TextFormField
            label="Titular de la cuenta"
            value={draft.holder}
            onChangeText={(v) => set({ holder: v })}
            onBlur={() =>
              setShown((s) => ({
                ...s,
                holder: payAccountErrors(account, draft).holder,
              }))
            }
            error={shown.holder}
            autoCapitalize="words"
            autoComplete="name"
            maxLength={255}
          />
        </FormSection>
      ) : draft.kind ? (
        <RecordNote
          text={
            account.kind === 'domiciliacion'
              ? 'Tu cuenta se queda guardada. Tesorería revisará los recibos domiciliados que tengas antes del próximo cobro.'
              : 'Tesorería te dirá cómo hacer el pago de cada cosa.'
          }
        />
      ) : null}

      {note ? <RecordNote tone={note.tone} text={note.text} /> : null}
    </AreaScreen>
  );
}

const styles = StyleSheet.create({
  lead: { ...typography.body },
  saved: { paddingHorizontal: 16, paddingVertical: 12, gap: 2 },
  savedLabel: { ...typography.caption },
  savedValue: { ...typography.body, fontVariant: ['tabular-nums'] },
  link: { ...typography.body, fontWeight: '600', paddingTop: 6 },
});
