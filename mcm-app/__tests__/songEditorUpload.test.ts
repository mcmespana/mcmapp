/**
 * La foto o el PDF de «Canción nueva» tiene que salir del móvil. Desde Expo 58
 * el `fetch` de la app es el de Expo, que no admite la forma `{ uri, name,
 * type }` de React Native: lanzaba antes de enviar nada y la app decía «El
 * cantoral no contesta» (25/12/2026). Aquí se arma el envío con el conversor
 * de verdad de Expo.
 */
import { convertFormDataAsync } from 'expo/src/winter/fetch/convertFormData';
import { readSongPhotos } from '@/services/songEditorService';

jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    type = 'image/jpeg';
    constructor(uri: string) {
      this.uri = uri;
    }
    get name() {
      return this.uri.split('/').pop();
    }
    async bytes() {
      return new TextEncoder().encode(`bytes de ${this.uri}`);
    }
  },
}));
jest.mock('firebase/database', () => ({
  getDatabase: jest.fn(),
  ref: jest.fn(),
  get: jest.fn(async () => ({ val: () => 'https://cantoral.test' })),
}));
jest.mock('@/utils/firebaseApp', () => ({ getFirebaseApp: jest.fn() }));
jest.mock('@/utils/firebaseAuth', () => ({
  getFirebaseAuth: () => ({ currentUser: { getIdToken: async () => 'pase' } }),
}));

/** El `FormData` de React Native, que es el que hay en el móvil. */
class NativeFormData {
  parts: [string, unknown][] = [];
  append(name: string, value: unknown) {
    this.parts.push([name, value]);
  }
  entries() {
    return this.parts;
  }
}

const realFetch = global.fetch;
const realFormData = global.FormData;
afterEach(() => {
  global.fetch = realFetch;
  global.FormData = realFormData;
});

it('en el móvil, el archivo sale entero hacia el cantoral', async () => {
  let sent = '';
  global.FormData = NativeFormData as unknown as typeof FormData;
  global.fetch = jest.fn(async (_url: string, init: { body: FormData }) => {
    const { body } = await convertFormDataAsync(init.body);
    sent = new TextDecoder().decode(body);
    return {
      ok: true,
      json: async () => ({ songs: [{ title: 'Noche', cho: '[G]Noche' }] }),
    };
  }) as unknown as typeof fetch;

  const songs = await readSongPhotos([
    { uri: 'file:///cache/hoja.jpg', name: 'foto-1.jpg', type: 'image/jpeg' },
  ]);

  expect(sent).toContain('name="files"; filename="hoja.jpg"');
  expect(sent).toContain('content-type: image/jpeg');
  expect(sent).toContain('bytes de file:///cache/hoja.jpg');
  expect(songs).toMatchObject([{ title: 'Noche', cho: '[G]Noche' }]);
});
