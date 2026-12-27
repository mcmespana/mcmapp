/** Las copias que se bajan para abrir un documento se borran al volver a la app, menos la que se está viendo. */
import { AppState } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { useClearOpenCopies } from '@/hooks/comunica/useDocuments';
import {
  clearViewingFile,
  setViewingFile,
} from '@/services/comunica/fileViewer';

const mockClear = jest.fn();
jest.mock('expo-router', () => ({ useRouter: jest.fn() }));
jest.mock('@/services/comunica/eventFiles', () => ({
  clearOpenCopies: () => mockClear(),
}));

it('volver a la app con el visor abierto no borra su copia: sin ella, «Compartir» no hace nada', async () => {
  let onChange: (s: 'active') => void = () => {};
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _type: string,
    fn: typeof onChange,
  ) => {
    onChange = fn;
    return { remove: jest.fn() };
  }) as never);
  await renderHook(() => useClearOpenCopies());
  expect(mockClear).toHaveBeenCalledTimes(1);

  setViewingFile({
    kind: 'pdf',
    uri: 'file:///cache/comunica/open/a.pdf',
    fileName: 'a.pdf',
    title: 'Autorización',
  });
  await act(async () => onChange('active'));
  expect(mockClear).toHaveBeenCalledTimes(1);

  clearViewingFile();
  await act(async () => onChange('active'));
  expect(mockClear).toHaveBeenCalledTimes(2);
});
