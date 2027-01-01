import { Linking, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { openSongInWebEditor, webEditorSongUrl } from '@/utils/webEditor';

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn().mockResolvedValue({ type: 'opened' }),
  WebBrowserPresentationStyle: { FULL_SCREEN: 'fullScreen' },
}));

const URL_VEN =
  'https://cantoraladmin.movimientoconsolacion.com/#/abrir/entrada/01.ven_a_celebrar.cho';
const realOS = Platform.OS;
const setOS = (os: string) =>
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true });

describe('editor web del cantoral', () => {
  beforeEach(() => jest.clearAllMocks());
  afterEach(() => {
    setOS(realOS);
    jest.restoreAllMocks();
  });

  it('lleva a la canción con la clave de la categoría y el fichero', () => {
    expect(webEditorSongUrl('entrada', '01.ven_a_celebrar.cho')).toBe(URL_VEN);
  });

  it('un nombre con espacios, barras o almohadillas no rompe la dirección', () => {
    const hash = new URL(webEditorSongUrl('otras', '07.a/b #c ñ.cho')).hash;
    const parts = hash.split('/');
    expect(parts).toHaveLength(4);
    expect(decodeURIComponent(parts[3])).toBe('07.a/b #c ñ.cho');
  });

  it.each(['ios', 'android'])(
    'en %s, el navegador del sistema dentro de la app',
    async (os) => {
      setOS(os);
      await openSongInWebEditor('entrada', '01.ven_a_celebrar.cho');
      expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
        URL_VEN,
        expect.objectContaining({ showInRecents: true }),
      );
    },
  );

  it('en web, otra pestaña', async () => {
    setOS('web');
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await openSongInWebEditor('entrada', '01.ven_a_celebrar.cho');
    expect(open).toHaveBeenCalledWith(URL_VEN);
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  });
});
