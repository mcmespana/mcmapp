/** «Sugerir canción» sin red: lo dice en vez de quedarse en «Enviando…». */
import { act, render, screen } from '@testing-library/react-native';
import SuggestSongModal from '@/components/SuggestSongModal';

const mockSent: { path: string; data: { title: string } }[] = [];
let mockOffline = false;
jest.mock('@/services/firebaseWrites', () => ({
  assertOnline: async () => {
    if (mockOffline) throw new Error('Network request failed (sin conexión)');
  },
  pushWithRetry: async (path: string, data: never) => {
    mockSent.push({ path, data });
  },
}));
jest.mock('@/components/BottomSheet', () => ({
  __esModule: true,
  default: ({ children }: { children: unknown }) => children,
  SheetScrollView: ({ children }: { children: unknown }) => children,
}));
jest.mock('@/components/ui/icons', () => ({ MaterialIcons: () => null }));
const mockType: Record<string, (t: string) => void> = {};
jest.mock('@/components/ui/AppTextField', () => (p: never) => {
  const { placeholder, onChangeText } = p as {
    placeholder: string;
    onChangeText: (t: string) => void;
  };
  mockType[placeholder] = onChangeText;
  return null;
});
let mockPress: () => Promise<void>;
jest.mock('@/components/ui/AppPrimaryButton', () => (p: never) => {
  mockPress = (p as { onPress: typeof mockPress }).onPress;
  return null;
});
jest.mock('@/contexts/UserProfileContext', () => ({
  useUserProfile: () => ({ profile: { name: '' } }),
}));
jest.mock('@/hooks/useResolvedProfileConfig', () => ({
  useResolvedProfileConfig: () => ({}),
}));

it('sin red lo dice, conserva lo escrito y se puede reintentar', async () => {
  const onClose = jest.fn();
  await render(
    <SuggestSongModal
      visible
      onClose={onClose}
      availableCategories={['entrada']}
      songsData={null}
      onSuccess={() => {}}
    />,
  );
  await act(async () => mockType['Nombre de la canción']('Alzad'));
  await act(async () => mockType['Nombre del artista o banda']('Kairoi'));

  mockOffline = true;
  await act(async () => mockPress());
  expect(
    screen.getByText('No se pudo enviar. Inténtalo de nuevo.'),
  ).toBeTruthy();
  expect(mockSent).toHaveLength(0);

  mockOffline = false;
  await act(async () => mockPress());
  expect(mockSent).toHaveLength(1);
  expect(mockSent[0].data.title).toBe('Alzad');
  expect(onClose).toHaveBeenCalled();
});
