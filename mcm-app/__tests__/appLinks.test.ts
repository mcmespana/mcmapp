import { internalPathFromAppUrl } from '@/utils/appLinks';

describe('internalPathFromAppUrl', () => {
  it('convierte un enlace web de la app en su ruta interna', () => {
    expect(internalPathFromAppUrl('https://mcm.expo.app/playlist?p=3751')).toBe(
      '/playlist?p=3751',
    );
    expect(internalPathFromAppUrl('https://www.MCM.expo.app/coro?c=1234')).toBe(
      '/coro?c=1234',
    );
    expect(internalPathFromAppUrl('https://mcm.expo.app')).toBe('/');
  });

  it('acepta el esquema propio', () => {
    expect(internalPathFromAppUrl('mcmapp://playlist?p=3751')).toBe(
      '/playlist?p=3751',
    );
  });

  it('deja en paz los enlaces de fuera', () => {
    expect(internalPathFromAppUrl('https://mcmespana.com/playlist?p=1')).toBe(
      null,
    );
    expect(internalPathFromAppUrl('https://mcm.expo.app.evil.com/x')).toBe(
      null,
    );
    expect(internalPathFromAppUrl('')).toBe(null);
  });
});
