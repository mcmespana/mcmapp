/** «Mis datos»: lo que se escribe no se pierde ni pisa lo de otra persona cuando llega algo del servidor. */
import { act, renderHook } from '@testing-library/react-native';
import { createFakeServer } from '@/services/comunica/fake';
import type { PersonDetails } from '@/services/comunica/contract';
import { usePersonDetailsForm } from '@/hooks/comunica/usePersonDetailsForm';

const setup = async () => {
  const fake = createFakeServer({ latencyMs: 0, persona: 'family' });
  const details = await fake.getProfileDetails('f-hijo-lucia');
  const { health } = await fake.getProfileHealth('f-hijo-lucia');
  const hook = await renderHook(
    ({ d, h }: { d: PersonDetails; h: typeof health }) =>
      usePersonDetailsForm(d, h, false),
    { initialProps: { d: details, h: health } },
  );
  return { hook, details, health };
};

it('lo escrito mientras se guarda sigue ahí, sin guardar, cuando contesta', async () => {
  const { hook, details, health } = await setup();
  await act(async () => {
    hook.result.current.set('mobile', '600111222');
    hook.result.current.setHealth('allergies', 'Polen');
  });
  const rebase = hook.result.current.rebaseTo;
  // El CRM tarda: mientras, se sigue escribiendo.
  await act(async () => {
    hook.result.current.set('city', 'Castellón');
    hook.result.current.setHealth('other', 'Gafas');
  });
  const saved = {
    ...details,
    contact: { ...details.contact, mobile: '+34 600111222' },
  };
  const savedHealth = { ...health, allergies: 'Polen' };
  await act(async () => {
    rebase(saved, savedHealth);
    await hook.rerender({ d: saved, h: savedHealth });
  });
  const f = hook.result.current;
  expect(f.form.city).toBe('Castellón');
  // Lo guardado, como lo ha dejado el servidor.
  expect(f.form.mobile).toBe('+34 600111222');
  expect(f.healthForm).toMatchObject({ allergies: 'Polen', other: 'Gafas' });
  expect(f.changes()).toEqual({ address: { city: 'Castellón' } });
  expect(f.healthChanges()).toEqual({ other: 'Gafas' });
});

it('con algo a medias, lo que cambia otra persona se adopta y no se le deshace al guardar', async () => {
  const { hook, details, health } = await setup();
  await act(async () => hook.result.current.set('city', 'Castellón'));
  const other = {
    ...details,
    contact: { ...details.contact, mobile: '611222333' },
  };
  await act(async () => hook.rerender({ d: other, h: health }));
  expect(hook.result.current.form.mobile).toBe('611222333');
  expect(hook.result.current.changes()).toEqual({
    address: { city: 'Castellón' },
  });
});
