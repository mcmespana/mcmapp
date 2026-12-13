// Cobrar en la puerta (check-in de un evento que se gestiona): al marcar
// «Llega» a quien debe algo (según el CRM o el precio en la puerta del
// evento), sale esta hoja con TRES botones grandes, un toque y listo:
//
//   · Bizum / Efectivo: ha llegado y ha pagado (lo cobrado queda apuntado
//     junto al check-in, no va al CRM).
//   · Entra sin pagar: ha llegado, y su fila se queda en rojo («Debe»).
//
// El importe sale relleno con lo que debe y se puede cambiar (paga la mitad,
// redondea…). Desde la ficha se abre igual, sin marcar la llegada, y con
// «Quitar el cobro» si ya tenía uno.
//
// `PriceSheet`: el precio en la puerta del evento (la cena de Navidad, 15 €).

import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { DOOR_AMOUNT_MAX, type DoorPay } from '@/services/comunica/contract';
import { h } from '@/utils/haptics';
import { euros } from '@/utils/comunica/checkin';
import { MARK_FILL } from '../comun/theme';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import { onColor } from '@/utils/colorUtils';

export interface PayTarget {
  registrationId: string;
  /** «Lucía García». */
  title: string;
  /** Lo que debe (se rellena el importe). */
  owed: number;
  /** Viene del CRM (si no, del precio en la puerta). */
  fromCrm: boolean;
  /** Al elegir, además marca la llegada. */
  arrive: boolean;
  /** Ya tiene un cobro apuntado: se ofrece quitarlo. */
  current?: DoorPay;
}

/** «12,5» o «12.50» → 12.5; vacío o raro → undefined. */
export function parseAmount(text: string): number | undefined {
  const clean = text.replace(/[€\s]/g, '').replace(',', '.');
  if (!clean) return undefined;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 && n <= DOOR_AMOUNT_MAX
    ? Math.round(n * 100) / 100
    : undefined;
}

const amountText = (n: number) =>
  n > 0 ? String(Math.round(n * 100) / 100).replace('.', ',') : '';

export default function PaySheet({
  target,
  onPick,
  onClose,
}: {
  target: PayTarget | null;
  /** `null` = quitar el cobro. */
  onPick: (target: PayTarget, pay: DoorPay | null, amount?: number) => void;
  onClose: () => void;
}) {
  const [shown, setShown] = useState(target);
  if (target && target !== shown) setShown(target);
  return (
    <BottomSheet
      visible={!!target}
      onClose={onClose}
      title={shown?.title ?? ''}
    >
      {shown ? (
        <PayChooser
          key={shown.registrationId}
          target={shown}
          onPick={onPick}
          onClose={onClose}
        />
      ) : (
        <View />
      )}
    </BottomSheet>
  );
}

function PayChooser({
  target,
  onPick,
  onClose,
}: {
  target: PayTarget;
  onPick: (target: PayTarget, pay: DoorPay | null, amount?: number) => void;
  onClose: () => void;
}) {
  const t = useComunicaTheme();
  const [amount, setAmount] = useState(amountText(target.owed));
  const value = parseAmount(amount);
  const pick = (pay: DoorPay | null) => {
    if (pay === 'unpaid') h.error();
    else h.formSuccess();
    onPick(target, pay, pay && pay !== 'unpaid' ? value : undefined);
    onClose();
  };
  const paid = MARK_FILL.yes;
  const paidInk = onColor(paid);
  return (
    <View style={styles.body}>
      <Text style={[styles.lead, { color: t.textSecondary }]}>
        {target.owed > 0
          ? `${target.arrive ? 'Llega y debe' : 'Debe'} ${euros(target.owed)}${target.fromCrm ? ' según el CRM' : ' (precio en la puerta)'}. ¿Cómo paga?`
          : '¿Cómo ha pagado?'}
      </Text>
      <View style={styles.amountRow}>
        <Text style={[styles.amountLabel, { color: t.text }]}>Importe</Text>
        <TextInput
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={t.textMuted}
          accessibilityLabel="Importe en euros"
          style={[
            styles.amount,
            { color: t.text, backgroundColor: t.backgroundSunken },
          ]}
        />
        <Text style={[styles.amountLabel, { color: t.text }]}>€</Text>
      </View>
      <View style={styles.big}>
        {(['bizum', 'cash'] as const).map((pay) => (
          <PressableFeedback
            key={pay}
            onPress={() => pick(pay)}
            accessibilityRole="button"
            accessibilityLabel={`${pay === 'bizum' ? 'Bizum' : 'Efectivo'}${value ? `, ${euros(value)}` : ''}${target.arrive ? '. Y ha llegado' : ''}`}
            style={[styles.payBtn, { backgroundColor: paid }]}
          >
            <PressableFeedback.Scale />
            <IconSymbol
              name={pay === 'cash' ? 'banknote' : 'eurosign.circle'}
              size={22}
              color={paidInk}
            />
            <Text style={[styles.payLabel, { color: paidInk }]}>
              {pay === 'bizum' ? 'Bizum' : 'Efectivo'}
            </Text>
          </PressableFeedback>
        ))}
      </View>
      <PressableFeedback
        onPress={() => pick('unpaid')}
        accessibilityRole="button"
        accessibilityLabel={
          target.arrive ? 'Entra sin pagar' : 'Marcar que no ha pagado'
        }
        style={[
          styles.unpaid,
          { backgroundColor: t.chip('negative').background },
        ]}
      >
        <IconSymbol
          name="exclamationmark.triangle.fill"
          size={18}
          color={t.chip('negative').text}
        />
        <Text style={[styles.unpaidLabel, { color: t.chip('negative').text }]}>
          {target.arrive ? 'Entra sin pagar' : 'No ha pagado'}
        </Text>
        <PressableFeedback.Highlight />
      </PressableFeedback>
      {target.current ? (
        <PressableFeedback
          onPress={() => pick(null)}
          accessibilityRole="button"
          style={styles.link}
        >
          <Text style={[styles.linkText, { color: t.accentText }]}>
            Quitar el cobro
          </Text>
        </PressableFeedback>
      ) : null}
    </View>
  );
}

/** El precio en la puerta del evento: lo que se cobra a quien no tiene pagos en el CRM. */
export function PriceSheet({
  visible,
  price,
  onSave,
  onClose,
}: {
  visible: boolean;
  price: number | null;
  onSave: (price: number | null) => void;
  onClose: () => void;
}) {
  const t = useComunicaTheme();
  const [text, setText] = useState(price ? amountText(price) : '');
  const value = parseAmount(text);
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Cobrar en la puerta"
    >
      <View style={styles.body}>
        <Text style={[styles.lead, { color: t.textSecondary }]}>
          Con un precio, al marcar «Llega» a quien no tiene pagos en el CRM te
          pregunta si paga con Bizum, en efectivo o entra sin pagar. Lo ven
          todos los que gestionan el evento y Comunica Tools.
        </Text>
        <View style={styles.amountRow}>
          <Text style={[styles.amountLabel, { color: t.text }]}>Precio</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            keyboardType="decimal-pad"
            placeholder="15"
            placeholderTextColor={t.textMuted}
            accessibilityLabel="Precio en la puerta, en euros"
            style={[
              styles.amount,
              { color: t.text, backgroundColor: t.backgroundSunken },
            ]}
          />
          <Text style={[styles.amountLabel, { color: t.text }]}>€</Text>
        </View>
        <PressableFeedback
          onPress={() => {
            if (!value) return;
            h.formSuccess();
            onSave(value);
            onClose();
          }}
          accessibilityRole="button"
          accessibilityState={{ disabled: !value }}
          style={[
            styles.payBtn,
            { backgroundColor: value ? t.accentFill : t.disabledFill },
          ]}
        >
          <Text
            style={[
              styles.payLabel,
              { color: value ? t.onAccent : t.textMuted },
            ]}
          >
            Guardar
          </Text>
          <PressableFeedback.Highlight />
        </PressableFeedback>
        {price ? (
          <PressableFeedback
            onPress={() => {
              h.remove();
              onSave(null);
              onClose();
            }}
            accessibilityRole="button"
            style={styles.link}
          >
            <Text style={[styles.linkText, { color: t.accentText }]}>
              No cobrar en la puerta
            </Text>
          </PressableFeedback>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 14, paddingBottom: 8 },
  lead: { ...typography.subhead },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  amountLabel: { ...typography.body, fontWeight: '600' },
  amount: {
    ...typography.h2,
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radii.sm,
    fontVariant: ['tabular-nums'],
  },
  big: { flexDirection: 'row', gap: 10 },
  payBtn: {
    flex: 1,
    minHeight: 64,
    borderRadius: radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  payLabel: { ...typography.title, fontWeight: '700' },
  unpaid: {
    minHeight: 52,
    borderRadius: radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  unpaidLabel: { ...typography.body, fontWeight: '700' },
  link: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  linkText: { ...typography.body, fontWeight: '600' },
});
