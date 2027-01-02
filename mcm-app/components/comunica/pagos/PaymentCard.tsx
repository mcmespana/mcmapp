// La tarjeta de un pago en «Pagos» (plan 15, `sticpa_payments_card`): cápsula con la fecha, el concepto, sus líneas («Para Lucía», el medio), el chip SOLO si
// dice algo que el bloque no dice (un devuelto, «Comprobando el pago») y el importe a la derecha, GRANDE y con cifras tabulares. Tocar la tarjeta abre la
// ficha. «Pagar con tarjeta» va al pie en estilo secundario (un solo principal por pantalla: con cinco tarjetas serían cinco degradados).

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { comunicaNow } from '@/services/comunica';
import type { Payment } from '@/services/comunica/contract';
import {
  amountSpoken,
  canPay,
  centsToEuro,
  paymentChip,
  paymentLines,
} from '@/utils/comunica/payments';
import { isPastDay } from '@/utils/comunica/dates';
import { madridDay } from '@/utils/comunica/madrid';
import { h } from '@/utils/haptics';
import CardSurface from '../comun/CardSurface';
import DateCapsule from '../comun/DateCapsule';
import StatusChip from '../comun/StatusChip';
import { useComunicaTheme } from '../comun/useComunicaTheme';

export default function PaymentCard({
  payment: p,
  onOpen,
  onPay,
}: {
  payment: Payment;
  onOpen: () => void;
  onPay: () => void;
}) {
  const t = useComunicaTheme();
  const today = madridDay(comunicaNow());
  const chip = paymentChip(p);
  const lines = paymentLines(p);
  const label = [chip?.label, p.title, ...lines, amountSpoken(p.amountCents)]
    .filter(Boolean)
    .join(', ');
  const payable = canPay(p);
  // «Pagar con tarjeta» va AL LADO del cuerpo que abre el pago, no dentro:
  // un botón dentro de otro es HTML inválido en web y, en el móvil, el lector
  // de pantalla no deja llegar al de dentro (pasada Emil, tanda 4).
  return (
    <CardSurface clip>
      <PressableFeedback
        onPress={() => {
          h.tap();
          onOpen();
        }}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="Abre el pago"
        style={[styles.body, payable && styles.bodyWithAction]}
      >
        <View style={styles.top}>
          {p.date ? (
            <DateCapsule
              day={p.date}
              tone={isPastDay(p.date, today) ? 'neutral' : 'brand'}
            />
          ) : null}
          <View style={styles.main}>
            {chip ? <StatusChip label={chip.label} tone={chip.tone} /> : null}
            <Text style={[styles.title, { color: t.text }]} numberOfLines={3}>
              {p.title}
            </Text>
            {lines.map((l) => (
              <Text key={l} style={[styles.line, { color: t.textSecondary }]}>
                {l}
              </Text>
            ))}
          </View>
          <Text
            accessibilityLabel={amountSpoken(p.amountCents)}
            style={[styles.amount, { color: t.text }]}
            maxFontSizeMultiplier={1.3}
          >
            {centsToEuro(p.amountCents)}
          </Text>
        </View>
      </PressableFeedback>
      {payable ? (
        <View style={styles.footer}>
          <PressableFeedback
            onPress={() => {
              h.tap();
              onPay();
            }}
            accessibilityRole="button"
            accessibilityLabel={`Pagar con tarjeta: ${p.title}${p.instalment ? `, plazo ${p.instalment.n}` : ''}`}
            style={[styles.pay, { borderColor: t.accentText }]}
          >
            <Text style={[styles.payLabel, { color: t.accentText }]}>
              Pagar con tarjeta
            </Text>
          </PressableFeedback>
        </View>
      ) : null}
    </CardSurface>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16 },
  bodyWithAction: { paddingBottom: 12 },
  footer: { paddingHorizontal: 16, paddingBottom: 16 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  main: { flex: 1, gap: 6 },
  title: { ...typography.title },
  line: { ...typography.subhead },
  amount: { ...typography.h3, fontVariant: ['tabular-nums'] },
  pay: {
    alignSelf: 'flex-start',
    minHeight: 44,
    borderWidth: 1.5,
    borderRadius: radii.pillFull,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payLabel: { ...typography.button },
});
