/** Al apuntarse, cancelar o pagar se vuelven a pedir las pantallas del perfil que cambian (y solo las suyas). */
import { QueryClient } from '@tanstack/react-query';
import { activitiesKey } from '@/hooks/comunica/useActivities';
import { areaKey } from '@/hooks/comunica/useAreaQuery';
import { calendarKey } from '@/hooks/comunica/useCalendar';
import { paymentsKey } from '@/hooks/comunica/usePayments';
import {
  invalidateAfterRegistration,
  registrationsKey,
} from '@/hooks/comunica/useRegistrations';

jest.mock('expo-router', () => ({ useRouter: jest.fn() }));

it('actividades, inscripciones, pagos y calendario', () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  const keys = [activitiesKey, registrationsKey, paymentsKey, calendarKey];
  for (const k of keys)
    for (const pid of ['lucia', 'nico']) qc.setQueryData(areaKey(k(pid)), {});
  invalidateAfterRegistration(qc, 'lucia');
  const stale = (pid: string) =>
    keys.map((k) => qc.getQueryState(areaKey(k(pid)))?.isInvalidated);
  expect(stale('lucia')).toEqual([true, true, true, true]);
  expect(stale('nico')).toEqual([false, false, false, false]);
});
