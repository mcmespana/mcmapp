// El cobro en la puerta de la pantalla de check-in: la hoja de «¿cómo paga?»
// al marcar «Llega» a quien debe, el aviso verde de lo cobrado y el precio en
// la puerta del evento (compartido con los demás gestores y Comunica Tools).
// Aparte de CheckinScreen para que esa pantalla no crezca más.

import React, { useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { IconSymbol } from '@/components/ui/IconSymbol';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { getComunicaApi } from '@/services/comunica';
import type { DoorPay, ManagedEventDetail } from '@/services/comunica/contract';
import { MANAGED_KEYS } from '@/hooks/comunica/managedEvents';
import { areaKey } from '@/hooks/comunica/useAreaQuery';
import {
  asksPayment,
  DOOR_PAY_LABEL,
  doorLine,
  doorTotals,
  euros,
  type CheckinRowModel,
} from '@/utils/comunica/checkin';
import { useComunicaTheme } from '../comun/useComunicaTheme';
import PaySheet, { PriceSheet, type PayTarget } from './PaySheet';

export function useDoorPay({
  eventId,
  doorPrice,
  setPay,
  afterArrival,
}: {
  eventId: string;
  doorPrice: number | null;
  setPay: (
    registrationId: string,
    pay: DoorPay | null,
    amount?: number,
    arrive?: boolean,
  ) => Promise<unknown>;
  /** Lo que se hace tras marcar la llegada (la habitación). */
  afterArrival: (id: string) => void;
}) {
  const qc = useQueryClient();
  const [target, setTarget] = useState<PayTarget | null>(null);
  const [priceOpen, setPriceOpen] = useState(false);
  const [priceError, setPriceError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Si debe algo, abre la hoja y devuelve true (la llegada va con el cobro). */
  const askOnArrive = useCallback((row: CheckinRowModel | undefined) => {
    if (!row || !asksPayment(row.pay) || row.pay.kind === 'none') return false;
    setTarget({
      registrationId: row.id,
      title: `${row.reg.firstName} ${row.reg.lastName}`,
      owed: 'amount' in row.pay ? (row.pay.amount ?? 0) : 0,
      fromCrm: !!row.reg.pay && row.reg.pay.due > 0,
      arrive: true,
    });
    return true;
  }, []);

  const flash = useCallback((text: string) => {
    setToast(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const onPick = useCallback(
    (t: PayTarget, pay: DoorPay | null, amount?: number) => {
      void setPay(t.registrationId, pay, amount, t.arrive);
      if (pay) {
        flash(
          pay === 'unpaid'
            ? `${t.title}: ${t.arrive ? 'ha entrado sin pagar' : 'no ha pagado'}`
            : `${t.title}: ${DOOR_PAY_LABEL[pay]}${amount ? ` ${euros(amount)}` : ''}${t.arrive ? ' · ha llegado' : ''}`,
        );
      }
      if (t.arrive) afterArrival(t.registrationId);
    },
    [setPay, flash, afterArrival],
  );

  const savePrice = useCallback(
    async (price: number | null) => {
      setPriceError(null);
      try {
        const res = await getComunicaApi().setManagedDoor(eventId, { price });
        qc.setQueryData<ManagedEventDetail>(
          areaKey(MANAGED_KEYS.event(eventId)),
          (old) => (old ? { ...old, doorPrice: res.doorPrice } : old),
        );
      } catch {
        setPriceError(
          'No se ha podido guardar el precio en la puerta. Prueba con cobertura.',
        );
      }
    },
    [eventId, qc],
  );

  const sheets = (
    <>
      <PaySheet
        target={target}
        onPick={onPick}
        onClose={() => setTarget(null)}
      />
      {priceOpen ? (
        <PriceSheet
          visible={priceOpen}
          price={doorPrice}
          onSave={(p) => void savePrice(p)}
          onClose={() => setPriceOpen(false)}
        />
      ) : null}
    </>
  );

  return {
    askOnArrive,
    openPrice: () => setPriceOpen(true),
    priceError,
    toast,
    sheets,
  };
}

/** «Cobrado: 24 € en efectivo · 1 ha entrado sin pagar», en rojo si alguien debe. */
export function DoorSummary({ rows }: { rows: readonly CheckinRowModel[] }) {
  const t = useComunicaTheme();
  const door = useMemo(() => doorTotals(rows), [rows]);
  const text = doorLine(door);
  if (!text) return null;
  const color =
    door.unpaidCount > 0 ? t.chip('negative').text : t.textSecondary;
  return (
    <Text style={[styles.summary, { color }]}>
      {door.cash > 0 || door.bizum > 0 || door.card > 0 ? 'Cobrado: ' : ''}
      {text}
    </Text>
  );
}

/** El aviso verde de «Lucía: Bizum 12 € · ha llegado». */
export function PayToast({ text }: { text: string | null }) {
  const t = useComunicaTheme();
  if (!text) return null;
  const chip = t.chip('positive');
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.toast, { backgroundColor: chip.background }]}
    >
      <IconSymbol name="checkmark.circle.fill" size={18} color={chip.text} />
      <Text style={[styles.text, { color: chip.text }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.sm,
  },
  text: { ...typography.body, flex: 1 },
  summary: { ...typography.subhead },
});
