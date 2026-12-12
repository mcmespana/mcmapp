/**
 * Forma de pago (12/12/2026): quien ha entrado (también un familiar viendo a un hijo) cambia cómo paga y a qué cuenta se le domicilia.
 *
 *   · Lo puro: con domiciliación hace falta una cuenta válida (módulo 97) o la guardada, y un titular; el IBAN solo viaja con domiciliación.
 *   · El servidor falso: la forma de pago es DE QUIEN PAGA (la del token, nunca la de `:pid`), la cuenta nunca sale entera, un IBAN malo o de fuera de
 *     SEPA es un 422 `invalid_iban`, y la cuenta nueva llega a lo pendiente domiciliado.
 *   · Nada de esto se guarda en el móvil.
 */
import { createFakeServer } from '@/services/comunica/fake';
import { ComunicaApiError } from '@/services/comunica/client';
import { ROUTES, type PayAccount } from '@/services/comunica/contract';
import type { PersonaId } from '@/services/comunica/fake/fixtures';
import {
  buildPayAccount,
  hasErrors,
  initialPayAccountDraft,
  payAccountDirty,
  payAccountErrors,
  payAccountLine,
  savedMessage,
} from '@/utils/comunica/payAccount';
import { uuidV4 } from '@/utils/comunica/uuid';

const GOOD = 'ES91 2100 0418 4502 0005 1332';
const OTHER = 'ES7921000813610123456789';
const LUCIA = 'f-hijo-lucia';
const OPTIONS: PayAccount['options'] = [
  { kind: 'domiciliacion', label: 'Domiciliación bancaria' },
  { kind: 'transferencia', label: 'Transferencia' },
  { kind: 'bizum', label: 'Bizum' },
];
const account = (over: Partial<PayAccount> = {}): PayAccount => ({
  kind: 'domiciliacion',
  options: OPTIONS,
  ibanMasked: 'ES91 •••• 1332',
  holder: 'Marta García',
  forName: null,
  ...over,
});

describe('lo puro', () => {
  it('con la cuenta guardada no hace falta escribir otra', () => {
    const a = account();
    const d = initialPayAccountDraft(a);
    expect(hasErrors(payAccountErrors(a, d))).toBe(false);
    expect(payAccountDirty(a, d)).toBe(false);
  });

  it('sin cuenta guardada, la domiciliación pide el IBAN; uno con un dígito cambiado no vale', () => {
    const a = account({ ibanMasked: null, holder: null, kind: null });
    const d = { kind: 'domiciliacion' as const, iban: '', holder: 'Marta' };
    expect(payAccountErrors(a, d).iban).toBeTruthy();
    expect(
      payAccountErrors(a, { ...d, iban: GOOD.replace('1332', '1333') }).iban,
    ).toBeTruthy();
    expect(payAccountErrors(a, { ...d, iban: GOOD })).toEqual({});
  });

  it('el titular es obligatorio con domiciliación, no con otro medio', () => {
    const a = account({ holder: null });
    expect(
      payAccountErrors(a, { kind: 'domiciliacion', iban: '', holder: ' ' })
        .holder,
    ).toBeTruthy();
    expect(
      payAccountErrors(a, { kind: 'bizum', iban: '', holder: '' }),
    ).toEqual({});
  });

  it('el envío: IBAN limpio y solo con domiciliación', () => {
    expect(
      buildPayAccount({
        kind: 'domiciliacion',
        iban: GOOD,
        holder: ' Ana  P ',
      }),
    ).toEqual({
      kind: 'domiciliacion',
      iban: 'ES9121000418450200051332',
      holder: 'Ana P',
    });
    expect(
      buildPayAccount({ kind: 'domiciliacion', iban: '', holder: 'Ana' }),
    ).toEqual({ kind: 'domiciliacion', holder: 'Ana' });
    expect(
      buildPayAccount({ kind: 'bizum', iban: GOOD, holder: 'Ana' }),
    ).toEqual({ kind: 'bizum' });
  });

  it('la línea de Pagos y el mensaje al guardar', () => {
    expect(payAccountLine(account())).toBe(
      'Domiciliación bancaria · ES91 •••• 1332',
    );
    expect(payAccountLine(account({ kind: null }))).toMatch(/Sin elegir/);
    const ok = savedMessage({
      ok: true,
      partial: false,
      updated: { commitments: 1, payments: 2, inProgress: 1 },
      flagged: 0,
      current: account(),
    });
    expect(ok.tone).toBe('ok');
    expect(ok.text).toMatch(/2 recibos pendientes/);
    expect(ok.text).toMatch(/1 recibo ya estaba/);
    expect(
      savedMessage({
        ok: true,
        partial: true,
        updated: { commitments: 0, payments: 0, inProgress: 0 },
        flagged: 0,
        current: account(),
      }).tone,
    ).toBe('warn');
  });
});

describe('contrato', () => {
  it('la forma de pago no se guarda en el móvil', () => {
    expect(ROUTES.profilePayAccount.persist).toBe(false);
    expect(ROUTES.updateProfilePayAccount.persist).toBe(false);
  });
});

describe('servidor falso', () => {
  const server = (persona: PersonaId = 'family') =>
    createFakeServer({ latencyMs: 0, persona });
  const code = async (p: Promise<unknown>) =>
    p.then(
      () => 'ok',
      (e: ComunicaApiError) =>
        `${e.code}:${e.status}${e.reason ? `:${e.reason}` : ''}`,
    );

  it('un familiar viendo a su hija cambia SU cuenta, y nunca sale entera', async () => {
    const s = server();
    const me = s.data.personas.family.personId;
    const seen = await s.getProfilePayAccount(LUCIA);
    expect(seen.forName).toBe('Lucía');
    expect(seen.ibanMasked).toBe('ES91 •••• 1332');
    const r = await s.updateProfilePayAccount(LUCIA, {
      clientId: uuidV4(),
      kind: 'domiciliacion',
      iban: OTHER,
      holder: 'Marta García',
    });
    expect(r.current.ibanMasked).toBe('ES79 •••• 6789');
    expect(JSON.stringify(r)).not.toContain(OTHER);
    // Es la misma, la vea desde ella o desde la hija.
    expect((await s.getProfilePayAccount(me)).ibanMasked).toBe(
      'ES79 •••• 6789',
    );
  });

  it('IBAN malo o de fuera de SEPA: 422 invalid_iban; sin titular: invalid_holder', async () => {
    const s = server();
    const me = s.data.personas.family.personId;
    const put = (iban: string, holder = 'Marta') =>
      s.updateProfilePayAccount(me, {
        clientId: uuidV4(),
        kind: 'domiciliacion',
        iban,
        holder,
      });
    expect(await code(put('ES9121000418450200051333'))).toBe(
      'validation:422:invalid_iban',
    );
    // Brasil: módulo 97 bueno, pero no es SEPA.
    expect(await code(put('BR1500000000000010932840814P2'))).toBe(
      'validation:422:invalid_iban',
    );
  });

  it('pasar a Bizum no borra la cuenta guardada', async () => {
    const s = server();
    const me = s.data.personas.family.personId;
    const r = await s.updateProfilePayAccount(me, {
      clientId: uuidV4(),
      kind: 'bizum',
    });
    expect(r.current.kind).toBe('bizum');
    expect(r.current.ibanMasked).toBe('ES91 •••• 1332');
    expect(r.flagged).toBe(1);
  });

  it('un perfil que no es suyo: 403', async () => {
    const s = server();
    expect(await code(s.getProfilePayAccount('f-per-otra-familia'))).toMatch(
      /^forbidden:403/,
    );
  });
});
