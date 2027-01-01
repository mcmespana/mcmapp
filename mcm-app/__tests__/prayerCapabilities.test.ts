import {
  bellAudioState,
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

describe('bellAudioState', () => {
  it('con vibración el audio no cuenta', () => {
    expect(bellAudioState('vibracion', null)).toBe('silent');
  });
  it('sin audio, o parado por otra app: hay que despertarlo', () => {
    expect(bellAudioState('gong', null)).toBe('wake');
    expect(bellAudioState('gong', { running: false, lag: 0, volume: 1 })).toBe(
      'wake',
    );
  });
  it('si el reloj del audio se quedó atrás, se reprograma', () => {
    expect(bellAudioState('cuenco', { running: true, lag: 5, volume: 1 })).toBe(
      'rearm',
    );
  });
  it('solo con el audio corriendo y al día se fía de la campana', () => {
    expect(
      bellAudioState('cuenco', { running: true, lag: 0.2, volume: 0.6 }),
    ).toBe('ok');
  });
  it('con el volumen multimedia por los suelos no se fía: no se oiría', () => {
    const con = (volume: number | null) =>
      bellAudioState('cuenco', { running: true, lag: 0, volume });
    expect(con(0)).toBe('quiet');
    expect(con(0.1)).toBe('quiet');
    expect(con(null)).toBe('ok'); // no se sabe: como siempre
  });
});
