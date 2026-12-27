// Pagos (plan 15): las lecturas y el pago con tarjeta de un perfil.
//
//   · NADA de Pagos va al móvil (importes, conceptos, cuenta enmascarada, correo del pagador): `persist: false` en el contrato, memoria 5 min y
//     `staleTime: 0` (el plugin no cachea Pagos, «es dinero»). A disco solo va el INTENTO EN CURSO (`attemptId`, `pid`, de dónde sale, hora; SIN importes),
//     en el cajón `payattempt` de la persona; se borra al terminar y al salir.
//   · Nada va por la cola: pagar exige conexión.
//   · La app nunca escribe en el CRM ni concluye «pagado» por su cuenta: el estado sale siempre de `check` (`cardAttempt.ts`).

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { comunicaNow, getComunicaApi } from '@/services/comunica';
import type {
  CardAttemptResult,
  CardAttemptStatus,
  PayAccountRead,
  PayAccountSaved,
  PayAccountWrite,
} from '@/services/comunica/contract';
import { readDrawer, writeDrawer } from '@/services/comunica/storage';
import {
  CANCELLED_CHECKS_MS,
  CONFIRM_GIVE_UP_MS,
  confirmDelay,
  INITIAL,
  reduce,
  type GatewayResult,
  type Phase,
} from '@/utils/comunica/cardAttempt';
import { uuidV4 } from '@/utils/comunica/uuid';
import { useClientId } from './useClientId';
import { useMe } from './useMe';
import { areaKey, useAreaQuery } from './useAreaQuery';
import { invalidateAfterRegistration } from './useRegistrations';

const GC = 5 * 60_000;

export const paymentsKey = (pid: string) => ['pagos', pid] as const;

export function usePayments(pid: string | null | undefined) {
  return useAreaQuery({
    key: [...paymentsKey(pid ?? '')],
    route: 'profilePayments',
    fetch: () => getComunicaApi().getProfilePayments(pid!),
    staleTime: 0,
    gcTime: GC,
    enabled: !!pid,
    retry: false,
  });
}

export function usePayment(pid: string | null | undefined, id: string) {
  return useAreaQuery({
    key: [...paymentsKey(pid ?? ''), 'detalle', id],
    route: 'profilePayment',
    fetch: () => getComunicaApi().getProfilePayment(pid!, id),
    staleTime: 0,
    gcTime: GC,
    enabled: !!pid && !!id,
    retry: false,
  });
}

export type PaySource = { payment: string } | { registration: string };

export function useCardCheckout(
  pid: string | null | undefined,
  source: PaySource | null,
) {
  const kind = source && 'payment' in source ? 'pago' : 'inscripcion';
  const id = source
    ? 'payment' in source
      ? source.payment
      : source.registration
    : '';
  return useAreaQuery({
    key: [...paymentsKey(pid ?? ''), 'pagar', kind, id],
    route: 'cardCheckout',
    fetch: () => getComunicaApi().getCardCheckout(pid!, source!),
    staleTime: 0,
    gcTime: 60_000,
    enabled: !!pid && !!source,
    retry: false,
  });
}

// ── El intento en curso (a disco, sin importes) ─────────────────────────────

interface Saved {
  attemptId: string;
  pid: string;
  source: PaySource;
  /** ms desde 1970. */
  at: number;
}
const SAVED_TTL_MS = 24 * 60 * 60 * 1000;

/** Lo guardado, uno por intento. Antes se guardaba uno suelto: también vale. */
async function readAttempts(personId: string): Promise<Saved[]> {
  const raw = await readDrawer<Saved | Saved[]>(personId, 'payattempt');
  return raw ? [raw].flat().filter((s) => !!s?.attemptId && !!s.source) : [];
}
const isRecent = (s: Saved) => comunicaNow().getTime() - s.at <= SAVED_TTL_MS;

// De una en una: dos cambios a la vez leerían lo mismo y se pisarían.
let writing: Promise<unknown> = Promise.resolve();
function changeAttempts(
  personId: string,
  change: (list: Saved[]) => Saved[],
): Promise<void> {
  const run = writing.then(async () => {
    const next = change((await readAttempts(personId)).filter(isRecent));
    await writeDrawer(personId, 'payattempt', next.length ? next : null);
  });
  writing = run.catch(() => {});
  return run;
}
const saveAttempt = (personId: string, s: Saved) =>
  changeAttempts(personId, (list) => [
    ...list.filter((x) => x.attemptId !== s.attemptId),
    s,
  ]);
const clearAttempt = (personId: string, attemptId: string) =>
  changeAttempts(personId, (list) =>
    list.filter((x) => x.attemptId !== attemptId),
  );

/**
 * Pagar con tarjeta: crea el intento (con un `clientId` NUEVO cada vez, también al reintentar), da la pasarela a la hoja, pregunta al servidor al volver y
 * sondea mientras el banco confirma. Devuelve la fase para pintar; nada más.
 */
export function useCardPayment(opts: { pid: string; source: PaySource }) {
  const { pid, source } = opts;
  const qc = useQueryClient();
  const personId = useMe().me?.personId ?? null;
  const [phase, dispatch] = useReducer(reduce, INITIAL as Phase);
  const [attempt, setAttempt] = useState<CardAttemptResult | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const returnedRef = useRef<GatewayResult>('closed');
  const startedAt = useRef(0);
  const amountRef = useRef(0);
  // El importe del intento en curso, para pintarlo en la hoja (un ref no se lee al pintar).
  const [amountCents, setAmountCents] = useState(0);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  const finish = useCallback(
    (s: CardAttemptStatus) => {
      if (s.state === 'paid' || s.state === 'confirming')
        invalidateAfterRegistration(qc, pid);
    },
    [qc, pid],
  );

  const start = useCallback(
    async (amountCents: number) => {
      clearTimers();
      amountRef.current = amountCents;
      setAmountCents(amountCents);
      dispatch({ type: 'create' });
      try {
        const a = await getComunicaApi().createCardAttempt(pid, {
          clientId: uuidV4(),
          source,
          amountCents,
          channel: 'sheet',
        });
        setAttempt(a);
        if (personId)
          void saveAttempt(personId, {
            attemptId: a.attemptId,
            pid,
            source,
            at: comunicaNow().getTime(),
          });
        returnedRef.current = 'closed';
        dispatch({ type: 'created', attemptId: a.attemptId });
      } catch {
        dispatch({ type: 'createFailed' });
      }
    },
    [pid, source, personId, clearTimers],
  );

  /** Lo que pasa tras volver del banco (o cerrar a medias): preguntar al servidor, que decide. */
  const runCheck = useCallback(
    async (attemptId: string, returned: GatewayResult) => {
      returnedRef.current = returned;
      startedAt.current = comunicaNow().getTime();
      dispatch({ type: 'gateway', returned });
      const api = getComunicaApi();
      const ask = (r?: GatewayResult) =>
        api.checkCardAttempt(pid, attemptId, r ? { returned: r } : {});
      try {
        let status = await ask(returned);
        // Cerrar a medias: se comprueba a los 0, 3 y 8 s por si llegó a pagar.
        if (returned === 'closed') {
          for (const ms of CANCELLED_CHECKS_MS.slice(1)) {
            if (status.state === 'paid' || status.state === 'confirming') break;
            await new Promise((r) => timers.current.push(setTimeout(r, ms)));
            status = await ask();
          }
        }
        finish(status);
        dispatch({ type: 'status', status, returned, elapsedMs: 0 });
        if (status.state !== 'confirming' && personId)
          void clearAttempt(personId, attemptId);
      } catch {
        // Sin saber qué pasó: no se dice «pagado» ni «no se cobró»; «esperando al banco» (`waiting`, no el «Pago hecho» de `confirming`, que es del servidor) y
        // se sigue preguntando.
        dispatch({
          type: 'status',
          status: { attemptId, state: 'confirming' },
          returned,
          elapsedMs: CONFIRM_GIVE_UP_MS,
        });
      }
    },
    [pid, finish, personId],
  );

  /** La hoja devolvió algo: `ok` o `ko` de la URL de vuelta, o `closed` si la cerró a medias. */
  const onGateway = useCallback(
    async (returned: GatewayResult) => {
      if (phase.kind !== 'paying') return;
      await runCheck(phase.attemptId, returned);
    },
    [phase, runCheck],
  );

  /**
   * La reserva: el navegador del sistema (`channel: 'browser'`). `open` abre la URL y dice cómo volvió (`ok`, `ko` o `closed`); el servidor, que
   * redirige a `mcmapp://comunica/pagos/vuelta`, es quien decide si se cobró.
   */
  const startBrowser = useCallback(
    async (
      amountCents: number,
      open: (launchUrl: string) => Promise<GatewayResult>,
    ) => {
      clearTimers();
      amountRef.current = amountCents;
      setAmountCents(amountCents);
      dispatch({ type: 'create' });
      try {
        const a = await getComunicaApi().createCardAttempt(pid, {
          clientId: uuidV4(),
          source,
          amountCents,
          channel: 'browser',
        });
        if ('simulated' in a) throw new Error('simulated');
        setAttempt(a);
        if (personId)
          void saveAttempt(personId, {
            attemptId: a.attemptId,
            pid,
            source,
            at: comunicaNow().getTime(),
          });
        dispatch({ type: 'created', attemptId: a.attemptId });
        await runCheck(a.attemptId, await open(a.launchUrl));
      } catch {
        dispatch({ type: 'createFailed' });
      }
    },
    [pid, source, personId, clearTimers, runCheck],
  );

  // El sondeo mientras el banco confirma: 2, 4, 8, 15 y 30 s y cada 30 s hasta 3 min.
  const attemptId =
    phase.kind === 'result' &&
    (phase.result === 'confirming' || phase.result === 'waiting')
      ? (attempt?.attemptId ?? null)
      : null;
  const resultKind = phase.kind === 'result' ? phase.result : null;
  useEffect(() => {
    if (!attemptId) return;
    let n = 0;
    let stopped = false;
    const tick = () => {
      const elapsed = comunicaNow().getTime() - startedAt.current;
      const wait = confirmDelay(n, elapsed);
      if (wait == null) {
        dispatch({
          type: 'poll',
          status: { attemptId, state: 'confirming' },
          elapsedMs: elapsed + 1,
        });
        return;
      }
      timers.current.push(
        setTimeout(async () => {
          if (stopped) return;
          n += 1;
          try {
            const s = await getComunicaApi().checkCardAttempt(
              pid,
              attemptId,
              {},
            );
            finish(s);
            dispatch({
              type: 'poll',
              status: s,
              elapsedMs: comunicaNow().getTime() - startedAt.current,
            });
            if (s.state === 'paid' && personId)
              void clearAttempt(personId, attemptId);
            if (s.state === 'confirming') tick();
          } catch {
            tick();
          }
        }, wait),
      );
    };
    tick();
    return () => {
      stopped = true;
    };
  }, [attemptId, resultKind, pid, finish, personId]);

  const retry = useCallback(() => {
    dispatch({ type: 'retry' });
    return start(amountRef.current);
  }, [start]);

  return {
    phase,
    attempt,
    start,
    startBrowser,
    onGateway,
    retry,
    amountCents,
  };
}

/** La inscripción que se está viendo y su pago: para saber si el intento guardado es SUYO. */
export interface ResumedFor {
  registrationId: string;
  paymentId: string | null;
}

/**
 * Si la app se cerró a mitad de pago: al volver a Pagos o a la inscripción con intentos en curso de menos de 24 h, se comprueban y se enseña el resultado UNA
 * vez; el registro local se borra. Con varios, manda el cobrado y luego el que espera al banco, que sigue guardado hasta saber cómo acaba. `null` mientras no hay nada que decir. Lo que se dice es del perfil `pid` y, en la ficha de una inscripción (`only`), solo si
 * se pagaba ESA: el intento de otra se deja guardado, que lo diga su ficha o Pagos.
 */
export function useResumedAttempt(
  pid: string | null | undefined,
  only?: ResumedFor,
) {
  const qc = useQueryClient();
  const personId = useMe().me?.personId ?? null;
  const registrationId = only?.registrationId ?? null;
  const paymentId = only?.paymentId ?? null;
  const scope = `${pid ?? ''}|${registrationId ?? ''}`;
  const [state, setState] = useState<{
    scope: string;
    status: CardAttemptStatus;
  } | null>(null);
  useEffect(() => {
    if (!personId || !pid) return;
    let cancelled = false;
    /** Cómo acabó un intento, o `null` si no toca decirlo aquí. */
    const check = async (saved: Saved): Promise<CardAttemptStatus | null> => {
      const mine =
        !registrationId ||
        ('payment' in saved.source
          ? saved.source.payment === paymentId
          : saved.source.registration === registrationId);
      // Otra inscripción seguro; un pago suelto puede ser de esta sin saberlo aún (lo dice la comprobación).
      if (!mine && 'registration' in saved.source) return null;
      try {
        const s = await getComunicaApi().checkCardAttempt(
          pid,
          saved.attemptId,
          {},
        );
        return !mine && s.registrationId !== registrationId ? null : s;
      } catch {
        // Sin red: se queda guardado para la próxima.
        return null;
      }
    };
    void (async () => {
      const all = await readAttempts(personId);
      // Los de hace más de un día se borran (`changeAttempts` ya los deja fuera).
      if (!all.every(isRecent)) await changeAttempts(personId, (list) => list);
      const saved = all.filter((s) => s.pid === pid && isRecent(s));
      const found = (await Promise.all(saved.map(check))).filter(
        (s): s is CardAttemptStatus => !!s,
      );
      if (cancelled || found.length === 0) return;
      if (found.some((s) => s.state === 'paid' || s.state === 'confirming'))
        invalidateAfterRegistration(qc, pid);
      const status =
        found.find((s) => s.state === 'paid') ??
        found.find((s) => s.state === 'confirming') ??
        found[0];
      setState({ scope, status });
      // Otro cobrado cuenta como dicho («Pago hecho» y la lista al día); uno que espera, no.
      for (const s of found)
        if (s.state !== 'confirming') await clearAttempt(personId, s.attemptId);
    })();
    return () => {
      cancelled = true;
    };
  }, [personId, pid, registrationId, paymentId, scope, qc]);
  return state?.scope === scope ? state.status : null;
}

// ── La forma de pago (12/12/2026) ───────────────────────────────────────────
//
// De QUIEN PAGA (quien ha entrado), también viendo a un hijo. Nada en el móvil: memoria 5 min y se vuelve a pedir al entrar. El IBAN escrito solo vive en
// el estado de la pantalla; el servidor devuelve lo releído, tapado.

export const payAccountKey = (pid: string) => ['pagos', pid, 'forma'] as const;

export function usePayAccount(pid: string | null | undefined) {
  return useAreaQuery({
    key: [...payAccountKey(pid ?? '')],
    route: 'profilePayAccount',
    fetch: () => getComunicaApi().getProfilePayAccount(pid!),
    staleTime: 0,
    gcTime: GC,
    enabled: !!pid,
    retry: false,
  });
}

/** Guarda directo y con conexión. Un `clientId` por «Guardar», el mismo al reintentar lo mismo tras un fallo de red o del CRM y otro si se corrige algo. */
export function useSavePayAccount(pid: string) {
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const id = useClientId();
  const save = useCallback(
    async (
      body: Omit<PayAccountWrite, 'clientId'>,
    ): Promise<PayAccountSaved> => {
      setSaving(true);
      try {
        const r = await getComunicaApi().updateProfilePayAccount(pid, {
          ...body,
          clientId: id.get([pid, body]),
        });
        id.done();
        qc.setQueryData<PayAccountRead>(areaKey(payAccountKey(pid)), {
          ...r.current,
          generatedAt: comunicaNow().toISOString(),
        });
        // La cuenta sale en los pagos (tapada) y en el alta de cualquier actividad.
        void qc.invalidateQueries({ queryKey: areaKey(['pagos']) });
        void qc.invalidateQueries({ queryKey: areaKey(['signup']) });
        return r;
      } catch (e) {
        id.after(e);
        throw e;
      } finally {
        setSaving(false);
      }
    },
    [pid, qc, id],
  );
  return { save, saving };
}
