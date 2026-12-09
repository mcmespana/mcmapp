import { ComunicaApiError } from '@/services/comunica/client';
import {
  areaRetry,
  areaRetryDelay,
  STALE,
} from '@/hooks/comunica/useAreaQuery';

const crm = (retryAfter?: number, reason?: string) =>
  new ComunicaApiError('crm_unavailable', 'x', 503, reason, retryAfter);
const net = () => new ComunicaApiError('network', 'x');

describe('reintentos de las lecturas del área', () => {
  it('el servidor caído: una sola vez; la red: dos', () => {
    expect(areaRetry(0, crm())).toBe(true);
    expect(areaRetry(1, crm())).toBe(false);
    expect(areaRetry(1, net())).toBe(true);
    expect(areaRetry(2, net())).toBe(false);
  });

  it('apagado a propósito, un 403 o un error cualquiera: ninguna', () => {
    expect(areaRetry(0, crm(undefined, 'switched_off'))).toBe(false);
    expect(areaRetry(0, new ComunicaApiError('forbidden', 'x', 403))).toBe(
      false,
    );
    expect(areaRetry(0, new Error('x'))).toBe(false);
  });

  it('con el servidor caído espera al menos 5 s, o lo que pida, con tope de 30 s', () => {
    expect(areaRetryDelay(0, crm())).toBe(5_000);
    expect(areaRetryDelay(1, crm())).toBe(10_000);
    expect(areaRetryDelay(0, crm(20))).toBe(20_000);
    expect(areaRetryDelay(0, crm(600))).toBe(30_000);
    expect(areaRetryDelay(0, net())).toBe(1_000);
  });

  it('lo que cambia por fuera vale 30 s, no 0', () => {
    expect(STALE.fresh).toBe(30_000);
  });
});
