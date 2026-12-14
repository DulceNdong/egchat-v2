import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface AuthState {
  user: any | null;
  token: string | null;
  setUser: (user: any, token: string) => void;
  clearUser: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  setUser: (user, token) => {
    set({ user, token });
    AsyncStorage.setItem('auth_user', JSON.stringify(user));
    AsyncStorage.setItem('auth_token', token);
  },
  clearUser: () => {
    set({ user: null, token: null });
    AsyncStorage.removeItem('auth_user');
    AsyncStorage.removeItem('auth_token');
  },
}));
