'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api, setTokens, clearTokens, extractError } from '@/lib/api';

export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  emailVerified: boolean;
  avatarUrl?: string;
  createdAt?: string;
  _count?: { ownedProjects: number };
}

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isInitialized: boolean;
  register: (email: string, name: string, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  requestOtp: (email: string) => Promise<{ expiresInSeconds: number }>;
  verifyOtp: (email: string, code: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => Promise<void>;
  fetchMe: () => Promise<void>;
  initialize: () => Promise<void>;
  updateUser: (updates: Partial<User>) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isLoading: false,
      isInitialized: false,

      initialize: async () => {
        if (typeof window === 'undefined') return;
        const token = localStorage.getItem('nexus_access_token');
        if (!token) { set({ isInitialized: true }); return; }
        try {
          await get().fetchMe();
        } catch {
          clearTokens();
          document.cookie = 'nexus_session=; path=/; max-age=0';
          set({ user: null });
        } finally {
          set({ isInitialized: true });
        }
      },

      register: async (email, name, password) => {
        set({ isLoading: true });
        try {
          const { data } = await api.post('/auth/register', { email, name, password });
          setTokens(data.accessToken, data.refreshToken);
          document.cookie = `nexus_session=1; path=/; max-age=900; SameSite=Lax`;
          set({ user: data.user });
        } finally {
          set({ isLoading: false });
        }
      },

      login: async (email, password) => {
        set({ isLoading: true });
        try {
          const { data } = await api.post('/auth/login', { email, password });
          setTokens(data.accessToken, data.refreshToken);
          document.cookie = `nexus_session=1; path=/; max-age=900; SameSite=Lax`;
          set({ user: data.user });
        } finally {
          set({ isLoading: false });
        }
      },

      requestOtp: async (email) => {
        set({ isLoading: true });
        try {
          const { data } = await api.post('/auth/otp/request', { email });
          return { expiresInSeconds: data.expiresInSeconds };
        } finally {
          set({ isLoading: false });
        }
      },

      verifyOtp: async (email, code) => {
        set({ isLoading: true });
        try {
          const { data } = await api.post('/auth/otp/verify', { email, code });
          setTokens(data.accessToken, data.refreshToken);
          document.cookie = `nexus_session=1; path=/; max-age=900; SameSite=Lax`;
          set({ user: data.user });
        } finally {
          set({ isLoading: false });
        }
      },

      loginWithGoogle: async (idToken) => {
        set({ isLoading: true });
        try {
          const { data } = await api.post('/auth/google', { idToken });
          setTokens(data.accessToken, data.refreshToken);
          document.cookie = `nexus_session=1; path=/; max-age=900; SameSite=Lax`;
          set({ user: data.user });
        } finally {
          set({ isLoading: false });
        }
      },

      logout: async () => {
        try { await api.post('/auth/logout'); } catch {}
        clearTokens();
        document.cookie = 'nexus_session=; path=/; max-age=0';
        set({ user: null });
      },

      fetchMe: async () => {
        const { data } = await api.get('/auth/me');
        set({ user: data });
      },

      updateUser: (updates) =>
        set((s) => ({ user: s.user ? { ...s.user, ...updates } : null })),
    }),
    { name: 'nexus-auth', partialize: (s) => ({ user: s.user }) },
  ),
);
