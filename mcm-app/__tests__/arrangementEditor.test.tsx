/**
 * Arreglos desde la hoja (admin): añadir uno encima de una línea, o cambiar y
 * quitar uno que ya está, por el camino del editor (`saveSongContent`). Lo
 * local solo cambia cuando el cantoral lo acepta (o lo deja en cola), y no se
 * empieza otro mientras se guarda uno (revisión, 10/12/2026).
 */
import { act, renderHook } from '@testing-library/react-native';
import { useArrangementEditor } from '@/hooks/useArrangementEditor';

const mockSave = jest.fn();
const mockToast = jest.fn();
const mockConfirm = jest.fn();
jest.mock('@/services/songEditorService', () => ({
  saveSongContent: (...a: unknown[]) => mockSave(...a),
  EditorApiError: class extends Error {},
}));
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: { show: (...a: unknown[]) => mockToast(...a) } }),
}));
jest.mock('@/utils/confirmDialog', () => ({
  confirmAsync: () => mockConfirm(),
}));
jest.mock('@/utils/haptics', () => ({
  h: { select: jest.fn(), limit: jest.fn(), formSuccess: jest.fn() },
}));

const CHO = '{title: X}\n[C]Uno\n{arr: Suave}\n[G]Dos';

function mount(setChordPro = jest.fn()) {
  return renderHook(() =>
    useArrangementEditor({
      chordPro: CHO,
      setChordPro,
      filename: 'x.cho',
      category: 'navidad',
      title: 'X',
    }),
  );
}

beforeEach(() => {
  mockSave.mockReset().mockResolvedValue({ where: 'sent', pushed: true });
  mockToast.mockReset();
  mockConfirm.mockReset().mockResolvedValue(true);
});

it('en una línea: uno nuevo encima, guardado como el editor', async () => {
  const set = jest.fn();
  const { result } = await mount(set);
  await act(async () => result.current.open(1));
  expect(result.current.modalProps.initialText).toBeUndefined();
  expect(result.current.modalProps.previewLine).toBe('Uno');
  expect(result.current.modalProps.onRemove).toBeUndefined();
  await act(async () => result.current.modalProps.onSave('Intro: piano'));
  const after = '{title: X}\n{arr: Intro: piano}\n[C]Uno\n{arr: Suave}\n[G]Dos';
  expect(mockSave).toHaveBeenCalledWith({
    filename: 'x.cho',
    category: 'navidad',
    title: 'X',
    before: CHO,
    after,
  });
  expect(set).toHaveBeenCalledWith(after);
  expect(result.current.visible).toBe(false);
  expect(mockToast.mock.calls[0][0].label).toMatch(/^Arreglo añadido/);
});

it('en un arreglo: se cambia en su sitio', async () => {
  const set = jest.fn();
  const { result } = await mount(set);
  await act(async () => result.current.open(2));
  expect(result.current.modalProps.initialText).toBe('Suave');
  await act(async () => result.current.modalProps.onSave('Fuerte'));
  expect(set).toHaveBeenCalledWith('{title: X}\n[C]Uno\n{arr: Fuerte}\n[G]Dos');
});

it('y se quita, preguntando antes', async () => {
  const set = jest.fn();
  const { result } = await mount(set);
  await act(async () => result.current.open(2));
  mockConfirm.mockResolvedValueOnce(false);
  await act(async () => result.current.modalProps.onRemove?.());
  expect(mockSave).not.toHaveBeenCalled();
  await act(async () => result.current.modalProps.onRemove?.());
  expect(set).toHaveBeenCalledWith('{title: X}\n[C]Uno\n[G]Dos');
});

it('si el cantoral no lo acepta, no cambia nada y lo dice', async () => {
  mockSave.mockRejectedValueOnce(new Error('No eres admin'));
  const set = jest.fn();
  const { result } = await mount(set);
  await act(async () => result.current.open(1));
  await act(async () => result.current.modalProps.onSave('Suave'));
  expect(set).not.toHaveBeenCalled();
  expect(result.current.visible).toBe(true);
  expect(result.current.modalProps.error).toBe('No eres admin');
});

it('mientras se guarda uno, no se empieza otro', async () => {
  let finish: (v: unknown) => void = () => {};
  mockSave.mockReturnValueOnce(new Promise((r) => (finish = r)));
  const { result } = await mount();
  await act(async () => result.current.open(1));
  await act(async () => result.current.modalProps.onSave('Suave'));
  expect(result.current.modalProps.saving).toBe(true);
  await act(async () => result.current.modalProps.onCancel());
  await act(async () => result.current.open(3));
  expect(result.current.visible).toBe(false);
  expect(mockToast.mock.calls[0][0].variant).toBe('warning');
  await act(async () => finish({ where: 'queued', pushed: false }));
  expect(mockToast.mock.calls[1][0].label).toMatch(/en este móvil/);
});
