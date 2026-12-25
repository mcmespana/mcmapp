/** Cerrar sesión no deja el nombre de esa cuenta para la siguiente persona. */
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import SocialLoginSection from '@/components/SocialLoginSection';

const mockSetProfile = jest.fn();
let mockName = '';
const mockSignOut = jest.fn(() => Promise.resolve());

jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: {
      uid: 'u1',
      email: 'a@example.org',
      displayName: 'Persona Uno',
      photoURL: null,
      provider: 'google',
    },
    loading: false,
    signOut: mockSignOut,
  }),
}));
jest.mock('@/contexts/UserProfileContext', () => ({
  useUserProfile: () => ({
    profile: { name: mockName },
    setProfile: mockSetProfile,
  }),
}));
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: { show: jest.fn() } }),
}));
jest.mock('@/utils/authHelpers', () => ({ writeUserOnLogin: jest.fn() }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }));

async function signOutWithName(name: string) {
  mockName = name;
  mockSetProfile.mockClear();
  const view = await render(<SocialLoginSection />);
  await act(async () => {
    fireEvent.press(view.getByLabelText('Cerrar sesión'));
  });
  expect(mockSignOut).toHaveBeenCalled();
}

it('borra el nombre que puso la cuenta', async () => {
  await signOutWithName('Persona Uno');
  expect(mockSetProfile).toHaveBeenCalledWith({ name: '' });
});

it('respeta un nombre distinto', async () => {
  await signOutWithName('Uno');
  expect(mockSetProfile).not.toHaveBeenCalled();
});
