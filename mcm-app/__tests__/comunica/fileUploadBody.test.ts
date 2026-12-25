/**
 * Lo que se sube en Comunica tiene que salir del móvil. Desde Expo 58 el
 * `fetch` de la app es el de Expo, que no admite `{ uri, name, type }`: lanzaba
 * antes de enviar nada (25/12/2026). Aquí se arma el envío con el conversor de
 * verdad de Expo.
 */
import fs from 'fs';
import path from 'path';
import { convertFormDataAsync } from 'expo/src/winter/fetch/convertFormData';
import { documentForm, uploadForm } from '@/services/comunica/client';

jest.mock('expo-file-system', () => ({
  Paths: { cache: { uri: 'file:///cache/' } },
  File: class {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    async bytes() {
      return new TextEncoder().encode(`bytes de ${this.uri}`);
    }
  },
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

const realFormData = global.FormData;
beforeEach(() => {
  global.FormData = NativeFormData as unknown as typeof FormData;
});
afterEach(() => {
  global.FormData = realFormData;
});

const file = {
  uri: 'file:///cache/DocumentPicker/8F2A.pdf',
  name: 'certificado.pdf',
  mimeType: 'application/pdf',
  size: 10,
};

it.each([
  ['documentos', () => documentForm({ clientId: 'c1' }, file)],
  [
    'certificados',
    () =>
      uploadForm(
        { clientId: 'c1', kind: 'x' } as unknown as Parameters<
          typeof uploadForm
        >[0],
        file,
      ),
  ],
])('%s: sale el archivo entero, con su nombre', async (_n, build) => {
  const { body } = await convertFormDataAsync(build());
  const sent = new TextDecoder().decode(body);
  expect(sent).toContain('name="clientId"');
  expect(sent).toContain('name="file"; filename="certificado.pdf"');
  expect(sent).toContain('content-type: application/pdf');
  expect(sent).toContain(`bytes de ${file.uri}`);
});

it('nadie en la app vuelve a mandar `{ uri }` en un FormData', () => {
  const root = path.resolve(__dirname, '../..');
  const walk = (d: string): string[] =>
    fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) return walk(p);
      return /\.tsx?$/.test(e.name) ? [p] : [];
    });
  const bad = ['app', 'components', 'hooks', 'services', 'utils']
    .flatMap((d) => walk(path.join(root, d)))
    .filter((f) =>
      /\.append\(\s*['"][^'"]+['"],\s*\{\s*uri\b/.test(
        fs.readFileSync(f, 'utf8'),
      ),
    )
    .map((f) => path.relative(root, f));
  expect(bad).toEqual([]);
});
