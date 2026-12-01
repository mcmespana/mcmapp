// utils/comunica/signupForm.ts
//
// El alta corta (plan 14): validar lo que hay en pantalla y armar el envío. PURO. Lo que enseña la app es cortesía: el guard de verdad es el servidor.
//
//   · Un grupo de opciones obligatorio por pregunta; el envío lleva el NÚMERO de opción (desde 1) y el servidor lo cambia por su texto.
//   · Las preguntas ABIERTAS (01/12/2026): texto libre y opcional; solo viajan las que llevan algo.
//   · Con precio y medios en el CRM: medio obligatorio; con domiciliación, IBAN válido (módulo 97). El IBAN solo viaja con domiciliación.
//     Con una cuenta YA guardada (`savedAccount`), la domiciliación sale elegida y no se pide el IBAN: lo pone el servidor.
//   · Comentarios (01/12/2026): un solo cuadro; con texto, las necesidades especiales a «sí» (`yesValue`) y el texto de descripción.
//   · Ni la persona inscrita ni quien paga viajan en el cuerpo: la persona es el `pid` de la ruta.

import type {
  PaymentMethod,
  SignupForm,
  SignupWrite,
} from '@/services/comunica/contract';
import { isValidIban, normalizeIban } from './iban';

export interface SignupDraft {
  /** Número de opción (desde 1) de cada pregunta, por su `n`. */
  answers: Partial<Record<1 | 2, number>>;
  /** Lo escrito en cada pregunta abierta, por su `n`. */
  texts: Partial<Record<1 | 2, string>>;
  method: PaymentMethod | null;
  /** Solo vive aquí, en el estado del formulario: nunca a una caché, una cola o un log. */
  iban: string;
  comments: string;
}

export const EMPTY_DRAFT: SignupDraft = {
  answers: {},
  texts: {},
  method: null,
  iban: '',
  comments: '',
};

/** ¿Se domicilia en la cuenta ya guardada? (sin escribir IBAN). */
export const usesSavedAccount = (
  form: Pick<SignupForm, 'savedAccount' | 'paymentMethods'>,
) =>
  form.savedAccount !== null &&
  form.paymentMethods.some((m) => m.key === 'direct_debit');

/** El borrador de partida: con la cuenta ya guardada, la domiciliación ya elegida (casi todo el mundo paga así). */
export const initialDraft = (
  form: Pick<SignupForm, 'savedAccount' | 'paymentMethods'>,
): SignupDraft => ({
  ...EMPTY_DRAFT,
  method: usesSavedAccount(form) ? 'direct_debit' : null,
});

/** Los comentarios → las necesidades especiales del CRM: «sí» y el texto si hay algo; si no, «no» y nada. */
export function commentsToSpecialNeeds(
  def: SignupForm['specialNeeds'],
  comments: string,
): { specialNeeds: string | null; specialNeedsDescription: string | null } {
  const text = comments.trim();
  const no = def.options.find((o) => o.value !== def.yesValue)?.value ?? null;
  return text
    ? { specialNeeds: def.yesValue, specialNeedsDescription: text }
    : { specialNeeds: no, specialNeedsDescription: null };
}

/** Las respuestas libres que llevan algo (en blanco no viajan: un servidor de antes no conoce `texts`). */
export const textsOf = (
  questions: readonly { n: 1 | 2 }[],
  texts: SignupDraft['texts'],
) =>
  questions
    .map((q) => ({ n: q.n, text: (texts[q.n] ?? '').trim() }))
    .filter((x) => x.text !== '');

export const SIGNUP_ERRORS = {
  answers: 'Contesta a todas las preguntas de la actividad.',
  payment: 'Elige cómo vas a pagar.',
  iban: 'El IBAN no parece válido.',
} as const;

export type SignupErrors = Partial<
  Record<'answers' | 'payment' | 'iban', string>
>;

/** ¿Hay que elegir cómo se paga? (con precio y medios en el CRM). */
export const needsPayment = (
  form: Pick<SignupForm, 'price' | 'paymentMethods'>,
) => form.price != null && form.price > 0 && form.paymentMethods.length > 0;

export function signupErrors(
  form: Pick<
    SignupForm,
    'questions' | 'price' | 'paymentMethods' | 'savedAccount'
  >,
  draft: SignupDraft,
): SignupErrors {
  const e: SignupErrors = {};
  if (form.questions.some((q) => !draft.answers[q.n]))
    e.answers = SIGNUP_ERRORS.answers;
  if (needsPayment(form)) {
    if (
      !draft.method ||
      !form.paymentMethods.some((m) => m.key === draft.method)
    )
      e.payment = SIGNUP_ERRORS.payment;
    else if (
      draft.method === 'direct_debit' &&
      !usesSavedAccount(form) &&
      !isValidIban(draft.iban)
    )
      e.iban = SIGNUP_ERRORS.iban;
  }
  return e;
}

/** El campo al que ir primero cuando falta algo (el orden de la pantalla). */
export const firstErrorField = (
  e: SignupErrors,
): 'answers' | 'payment' | 'iban' | null =>
  e.answers ? 'answers' : e.payment ? 'payment' : e.iban ? 'iban' : null;

export function buildSignup(
  form: Pick<
    SignupForm,
    | 'questions'
    | 'textQuestions'
    | 'price'
    | 'paymentMethods'
    | 'specialNeeds'
    | 'savedAccount'
  >,
  draft: SignupDraft,
  clientId: string,
  eventId: string,
): SignupWrite {
  const pays = needsPayment(form);
  // Con la cuenta guardada no viaja ningún IBAN: lo pone el servidor.
  const iban =
    draft.method === 'direct_debit' && !usesSavedAccount(form)
      ? normalizeIban(draft.iban)
      : undefined;
  const texts = textsOf(form.textQuestions, draft.texts);
  return {
    clientId,
    eventId,
    answers: form.questions.map((q) => ({
      n: q.n,
      option: draft.answers[q.n] as number,
    })),
    ...(texts.length ? { texts } : {}),
    payment:
      pays && draft.method
        ? { method: draft.method, ...(iban ? { iban } : {}) }
        : null,
    ...commentsToSpecialNeeds(form.specialNeeds, draft.comments),
  };
}

/** El título de cada pregunta: la pregunta, o «Elige una opción» («Elige una opción (2)» si hay dos sin texto). */
export function questionTitle(
  q: { n: 1 | 2; prompt: string | null },
  total: number,
): string {
  if (q.prompt) return q.prompt;
  return total > 1 ? `Elige una opción (${q.n})` : 'Elige una opción';
}
