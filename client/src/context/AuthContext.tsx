import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, type ReactNode } from 'react';
import { apiFetch, ApiClientError } from '../api/client';
import type { Barber } from '../types/api';

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  phone: string;
  shopName?: string;
  shopAddress?: string;
  shopLocationUrl?: string;
  joinShopSlug?: string;
  joinShopSlugs?: string[];
  slug?: string;
  slotMinutes?: number;
}

interface AuthContextValue {
  barber: Barber | null;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<Barber>;
  register: (input: RegisterInput) => Promise<Barber>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const AUTH_QUERY_KEY = ['auth', 'me'] as const;

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data: barber = null, isLoading } = useQuery<Barber | null>({
    queryKey: AUTH_QUERY_KEY,
    queryFn: async () => {
      try {
        const res = await apiFetch<{ barber: Barber }>('/api/auth/me');
        return res.barber;
      } catch (err) {
        if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  async function login(input: LoginInput): Promise<Barber> {
    const res = await apiFetch<{ barber: Barber }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    queryClient.setQueryData(AUTH_QUERY_KEY, res.barber);
    queryClient.setQueryData(['owner', 'auth', 'me'], null);
    return res.barber;
  }

  async function register(input: RegisterInput): Promise<Barber> {
    const res = await apiFetch<{ barber: Barber }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    queryClient.setQueryData(AUTH_QUERY_KEY, res.barber);
    queryClient.setQueryData(['owner', 'auth', 'me'], null);
    return res.barber;
  }

  async function logout(): Promise<void> {
    await apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    queryClient.setQueryData(AUTH_QUERY_KEY, null);
    queryClient.removeQueries({ queryKey: ['barber'] });
  }

  return (
    <AuthContext.Provider value={{ barber, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
