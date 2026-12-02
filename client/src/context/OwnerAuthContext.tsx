import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, type ReactNode } from 'react';
import { apiFetch, ApiClientError } from '../api/client';
import type { OwnerShop, ShopOwner } from '../types/api';

export interface OwnerLoginInput {
  email: string;
  password: string;
}

export interface OwnerRegisterInput {
  name: string;
  email: string;
  password: string;
  phone: string;
  shopName: string;
  shopSlug?: string;
  address?: string;
  locationUrl?: string;
}

interface OwnerAuthContextValue {
  owner: ShopOwner | null;
  shop: OwnerShop | null;
  isLoading: boolean;
  login: (input: OwnerLoginInput) => Promise<void>;
  register: (input: OwnerRegisterInput) => Promise<void>;
  logout: () => Promise<void>;
}

const OwnerAuthContext = createContext<OwnerAuthContextValue | null>(null);
const OWNER_AUTH_KEY = ['owner', 'auth', 'me'] as const;

export function OwnerAuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<{ owner: ShopOwner; shop: OwnerShop | null } | null>({
    queryKey: OWNER_AUTH_KEY,
    queryFn: async () => {
      try {
        return await apiFetch<{ owner: ShopOwner; shop: OwnerShop | null }>('/api/owner/auth/me');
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

  async function login(input: OwnerLoginInput): Promise<void> {
    const res = await apiFetch<{ owner: ShopOwner; shop: OwnerShop | null }>(
      '/api/owner/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
    queryClient.setQueryData(OWNER_AUTH_KEY, res);
    queryClient.setQueryData(['auth', 'me'], null);
    void queryClient.invalidateQueries({ queryKey: ['owner', 'shop'] });
  }

  async function register(input: OwnerRegisterInput): Promise<void> {
    const res = await apiFetch<{ owner: ShopOwner; shop: OwnerShop | null }>(
      '/api/owner/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
    queryClient.setQueryData(OWNER_AUTH_KEY, res);
    queryClient.setQueryData(['auth', 'me'], null);
    void queryClient.invalidateQueries({ queryKey: ['public', 'shops'] });
  }

  async function logout(): Promise<void> {
    await apiFetch<{ ok: boolean }>('/api/owner/auth/logout', { method: 'POST' });
    queryClient.setQueryData(OWNER_AUTH_KEY, null);
    queryClient.removeQueries({ queryKey: ['owner'] });
  }

  return (
    <OwnerAuthContext.Provider
      value={{
        owner: data?.owner ?? null,
        shop: data?.shop ?? null,
        isLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </OwnerAuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useOwnerAuth(): OwnerAuthContextValue {
  const ctx = useContext(OwnerAuthContext);
  if (!ctx) {
    throw new Error('useOwnerAuth must be used inside OwnerAuthProvider');
  }
  return ctx;
}
