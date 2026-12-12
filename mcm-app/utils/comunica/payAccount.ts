// utils/comunica/payAccount.ts
//
// La forma de pago (12/12/2026): cómo paga quien ha entrado y a qué cuenta se le domicilia. Lo puro de la pantalla: validar lo escrito, armar el
// envío y decir qué ha pasado al guardar. El servidor lo vuelve a comprobar todo (también que el IBAN sea de un país SEPA); aquí solo se evita ir y
// volver con algo que se sabe mal. El IBAN escrito NUNCA va a un log, una caché ni una cola.

import type {
  PayAccount,
  PayAccountKind,
  PayAccountSaved,
  PayAccountWrite,
} from '@/services/comunica/contract';
import { isValidIban, normalizeIban } from './iban';

export interface PayAccountDraft {
  kind: PayAccountKind | null;
  /** Vacío = mantener la cuenta guardada. */
  iban: string;
  holder: string;
}

export interface PayAccountErrors {
  kind?: string;
  iban?: string;
  holder?: string;
}

export const PAY_ACCOUNT_TEXT = {
  noKind: 'Elige cómo quieres pagar.',
  noIban: 'Escribe el IBAN de la cuenta.',
  badIban: 'Ese IBAN no parece válido. Revisa que lo hayas copiado entero.',
  noHolder: 'Escribe el nombre del titular de la cuenta.',
} as const;

export const initialPayAccountDraft = (a: PayAccount): PayAccountDraft => ({
  kind: a.kind,
  iban: '',
  holder: a.holder ?? '',
});

/** Con domiciliación hace falta una cuenta (la escrita o la guardada) y un titular. */
export function payAccountErrors(
  a: PayAccount,
  d: PayAccountDraft,
): PayAccountErrors {
  const e: PayAccountErrors = {};
  if (!d.kind) e.kind = PAY_ACCOUNT_TEXT.noKind;
  if (d.kind !== 'domiciliacion') return e;
  const iban = normalizeIban(d.iban);
  if (iban) {
    if (!isValidIban(iban)) e.iban = PAY_ACCOUNT_TEXT.badIban;
  } else if (!a.ibanMasked) e.iban = PAY_ACCOUNT_TEXT.noIban;
  if (!d.holder.trim()) e.holder = PAY_ACCOUNT_TEXT.noHolder;
  return e;
}

export const hasErrors = (e: PayAccountErrors) =>
  !!(e.kind || e.iban || e.holder);

/** ¿Hay algo que guardar? */
export function payAccountDirty(a: PayAccount, d: PayAccountDraft): boolean {
  if (d.kind !== a.kind) return true;
  if (d.kind !== 'domiciliacion') return false;
  return (
    normalizeIban(d.iban) !== '' || d.holder.trim() !== (a.holder ?? '').trim()
  );
}

/** El cuerpo, sin `clientId`. El IBAN y el titular solo viajan con domiciliación. */
export function buildPayAccount(
  d: PayAccountDraft,
): Omit<PayAccountWrite, 'clientId'> {
  if (d.kind !== 'domiciliacion') return { kind: d.kind! };
  const iban = normalizeIban(d.iban);
  return {
    kind: 'domiciliacion',
    ...(iban ? { iban } : {}),
    holder: d.holder.replace(/\s+/g, ' ').trim(),
  };
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** Lo que se dice al guardar bien. */
export function savedMessage(r: PayAccountSaved): {
  tone: 'ok' | 'warn';
  text: string;
} {
  if (r.partial)
    return {
      tone: 'warn',
      text: 'Guardado, pero algún recibo pendiente no se ha podido cambiar. Avisa a tesorería de tu delegación.',
    };
  const parts = ['Guardado.'];
  if (r.updated.payments > 0)
    parts.push(
      `La cuenta nueva se usará en ${plural(r.updated.payments, 'recibo pendiente', 'recibos pendientes')}.`,
    );
  if (r.updated.inProgress > 0)
    parts.push(
      `${plural(r.updated.inProgress, 'recibo ya estaba', 'recibos ya estaban')} en camino al banco y se cobrará${r.updated.inProgress === 1 ? '' : 'n'} en la cuenta anterior.`,
    );
  if (r.flagged > 0)
    parts.push(
      'Tesorería revisará tus recibos domiciliados antes del próximo cobro.',
    );
  return { tone: 'ok', text: parts.join(' ') };
}

/** La línea de la fila de «Pagos»: «Domiciliación · ES93 •••• 8644». */
export function payAccountLine(a: PayAccount): string {
  if (!a.kind) return 'Sin elegir. Toca para elegir cómo pagas.';
  const label = a.options.find((o) => o.kind === a.kind)?.label ?? a.kind;
  return a.kind === 'domiciliacion' && a.ibanMasked
    ? `${label} · ${a.ibanMasked}`
    : label;
}
