import {
  RESUME_TTL_MS,
  buildResumePath,
  routeToResume,
  serializeNote,
} from '@/utils/otaResume';

describe('otaResume', () => {
  it('no recuerda ni la raíz ni el onboarding', () => {
    expect(buildResumePath('/')).toBeNull();
    expect(buildResumePath('/onboarding')).toBeNull();
    expect(buildResumePath(null)).toBeNull();
  });

  it('guarda la ruta con sus parámetros de texto', () => {
    expect(buildResumePath('/panuelo')).toBe('/panuelo');
    expect(
      buildResumePath('/cancionero/cancion', { filename: 'a b.cho' }),
    ).toBe('/cancionero/cancion?filename=a%20b.cho');
  });

  it('no repite enlaces de un solo uso', () => {
    expect(buildResumePath('/panuelo', { codigo: 'X', intercambio: 'Y' })).toBe(
      '/panuelo',
    );
  });

  it('vuelve a la ruta anotada si es reciente', () => {
    const raw = serializeNote('/panuelo', 1000);
    expect(routeToResume(raw, 1000 + 5000)).toBe('/panuelo');
  });

  it('ignora notas caducadas, rotas o ajenas', () => {
    expect(routeToResume(serializeNote('/panuelo', 0), RESUME_TTL_MS + 1)).toBe(
      null,
    );
    expect(routeToResume('no es json', 0)).toBeNull();
    expect(routeToResume(null, 0)).toBeNull();
    expect(routeToResume(serializeNote('//evil.com', 0), 1)).toBeNull();
    expect(routeToResume(serializeNote('https://x', 0), 1)).toBeNull();
    expect(routeToResume(serializeNote('/onboarding', 0), 1)).toBeNull();
  });
});
