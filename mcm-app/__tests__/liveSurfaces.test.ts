import {
  LIVE_SURFACE_ROUTES,
  isLiveSurfaceData,
  liveSurfaceData,
} from '@/utils/liveActivity/surfaces';
import { liveColors } from '@/utils/liveActivity/liveColors';

describe('isLiveSurfaceData', () => {
  it('reconoce lo suyo y solo con su ruta de la lista cerrada', () => {
    expect(isLiveSurfaceData(liveSurfaceData('horario'))).toBe(true);
    expect(isLiveSurfaceData(liveSurfaceData('coro'))).toBe(true);
    expect(
      isLiveSurfaceData({
        liveSurface: 'coro',
        internalRoute: '/(tabs)/comunica',
      }),
    ).toBe(false);
    expect(isLiveSurfaceData({ internalRoute: LIVE_SURFACE_ROUTES.coro })).toBe(
      false,
    );
    expect(isLiveSurfaceData(null)).toBe(false);
  });
});

describe('liveColors', () => {
  it('relleno de marca, tinta por contraste y acento legible sobre negro', () => {
    const blue = liveColors('#253883');
    expect(blue.bg).toBe('#253883');
    expect(blue.ink).toBe('#FFFFFF');
    expect(blue.accentOnDark).not.toBe('#253883'); // sobre negro no se ve
    const yellow = liveColors('#f4c11e');
    expect(yellow.bg).toBe('#F4C11E');
    expect(yellow.ink).toBe('#1C1C1E');
    expect(liveColors('#abc').bg).toBe('#AABBCC');
  });
});
