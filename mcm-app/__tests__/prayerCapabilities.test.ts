import {
  bellsRingWhenLocked,
  offerKeepAwake,
} from '@/utils/prayerCapabilities';

describe('bellsRingWhenLocked', () => {
  it('desde el binario 2.7, en iOS y Android', () => {
    expect(bellsRingWhenLocked('2.7.0', 'ios')).toBe(true);
    expect(bellsRingWhenLocked('2.8.1', 'android')).toBe(true);
  });
  it('no en la 2.6, ni en web, ni sin versión (desarrollo)', () => {
    expect(bellsRingWhenLocked('2.6.0', 'ios')).toBe(false);
    expect(bellsRingWhenLocked('2.7.0', 'web')).toBe(false);
    expect(bellsRingWhenLocked(null, 'ios')).toBe(false);
  });
});

describe('offerKeepAwake', () => {
  it('sobra si las campanas suenan bloqueado, salvo con vibración', () => {
    expect(offerKeepAwake(true, 'cuenco')).toBe(false);
    expect(offerKeepAwake(true, 'vibracion')).toBe(true);
    expect(offerKeepAwake(false, 'cuenco')).toBe(true);
  });
});
