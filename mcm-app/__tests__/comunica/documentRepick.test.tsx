/** «Subir un documento»: elegir un segundo archivo que no vale no estropea el primero, que sigue elegido. */
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { UploadFile } from '@/services/comunica/client';

const mockDeleteCopy = jest.fn();
const mockPicker: {
  onPicked?: (f: UploadFile | null, problem: string | null) => void;
} = {};
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ back: jest.fn() }),
}));
jest.mock('@/services/comunica/localFiles', () => ({
  deleteLocalCopy: (uri: string) => mockDeleteCopy(uri),
}));
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: { show: jest.fn() } }),
}));
jest.mock('@/hooks/comunica/useActiveProfile', () => ({
  useActiveProfile: () => ({ active: { id: 'hijo-1' } }),
}));
jest.mock('@/hooks/comunica/useDocuments', () => ({
  useDocumentWrites: () => ({ busy: null, create: jest.fn() }),
}));
jest.mock('@/components/comunica/comun/AreaScreen', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/components/comunica/comun/form/FormField', () => ({
  TextFormField: () => null,
}));
jest.mock('@/components/comunica/documentos/FilePickerRows', () => ({
  __esModule: true,
  default: (p: typeof mockPicker) => {
    mockPicker.onPicked = p.onPicked;
    return null;
  },
}));

// eslint-disable-next-line import/first
import DocumentUploadScreen from '@/components/comunica/documentos/DocumentUploadScreen';

const file = (name: string): UploadFile => ({
  uri: `file:///cache/${name}`,
  name,
  mimeType: 'application/pdf',
  size: 1000,
});
const pick = (f: UploadFile | null, problem: string | null = null) =>
  act(async () => mockPicker.onPicked?.(f, problem));

let tree: ReactTestRenderer;
beforeEach(async () => {
  mockDeleteCopy.mockReset();
  await act(async () => {
    tree = create(<DocumentUploadScreen />);
  });
});

it('si el segundo no vale, no se borra la copia del primero', async () => {
  await pick(file('primero.pdf'));
  await pick(null, 'Ese tipo de archivo no se puede subir');
  expect(JSON.stringify(tree.toJSON())).toContain('primero.pdf');
  // Sin su copia en el móvil, «Subir documento» fallaría siempre.
  expect(mockDeleteCopy).not.toHaveBeenCalled();
});

it('si el segundo vale, la copia del primero se borra; y al salir, la del segundo', async () => {
  await pick(file('primero.pdf'));
  await pick(file('segundo.pdf'));
  expect(mockDeleteCopy.mock.calls).toEqual([['file:///cache/primero.pdf']]);
  await act(async () => tree.unmount());
  expect(mockDeleteCopy).toHaveBeenLastCalledWith('file:///cache/segundo.pdf');
});
