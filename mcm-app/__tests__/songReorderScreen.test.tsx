/**
 * Ordenar canciones (administradores): lo movido sin guardar no se pierde al
 * volver a tocar la categoría ya elegida.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import SongReorderScreen from '@/app/screens/SongReorderScreen';

jest.mock('expo-router', () => {
  const navigation = { setOptions: jest.fn() };
  return { router: { back: jest.fn() }, useNavigation: () => navigation };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('heroui-native', () => {
  const { Pressable } = jest.requireActual('react-native');
  return {
    PressableFeedback: Object.assign(Pressable, { Highlight: () => null }),
  };
});
jest.mock('react-native-reorderable-list', () => {
  const { FlatList } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: FlatList,
    useReorderableDrag: () => jest.fn(),
  };
});
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: { show: jest.fn() } }),
}));
jest.mock('@/hooks/useAdminStatus', () => ({
  useAdminStatus: () => ({ isAdmin: true, loading: false }),
}));
const mockData = {
  entrada: {
    categoryTitle: 'A. Entrada',
    songs: [
      { filename: '01.uno.cho', title: 'Uno' },
      { filename: '02.dos.cho', title: 'Dos' },
    ],
  },
};
jest.mock('@/hooks/useFirebaseData', () => ({
  useFirebaseData: () => ({ data: mockData }),
}));

it('tocar otra vez la categoría elegida no deshace lo movido', async () => {
  await render(<SongReorderScreen />);
  await fireEvent.press(screen.getByText('Entrada'));
  await fireEvent.press(screen.getByLabelText('Bajar Uno'));
  expect(screen.getByLabelText('1. Dos')).toBeTruthy();
  await fireEvent.press(screen.getByText('Entrada'));
  expect(screen.getByLabelText('1. Dos')).toBeTruthy();
});
