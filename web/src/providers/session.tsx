import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { api, ApiError } from '../lib/api';
import type { Role, User } from '../types';

interface SessionValue {
  user: User | null;
  isLoading: boolean;
  error: ApiError | null;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export const HOME_BY_ROLE: Record<Role, string> = {
  ADMIN: '/admin',
  TEACHER: '/teacher',
  STUDENT: '/student',
};

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const session = useQuery({
    queryKey: ['session'],
    queryFn: async () => {
      try {
        const response = await api<{ user: User }>('/auth/me');
        return response.data.user;
      } catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return null;
        throw error;
      }
    },
    retry: (count, error) => !(error instanceof ApiError && (error.status === 401 || error.status === 403)) && count < 2,
    staleTime: 60_000,
  });

  const loginMutation = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const response = await api<{ user: User }>('/auth/login', { method: 'POST', body: { email, password } });
      return response.data.user;
    },
    onSuccess: (user) => {
      queryClient.removeQueries({ queryKey: ['conversations'] });
      queryClient.removeQueries({ queryKey: ['conversation'] });
      queryClient.removeQueries({ queryKey: ['admin'] });
      queryClient.setQueryData(['session'], user);
    },
  });

  const login = useCallback(
    async (email: string, password: string) => {
      const user = await loginMutation.mutateAsync({ email, password });
      await queryClient.invalidateQueries({ queryKey: ['session'] });
      return user;
    },
    [loginMutation, queryClient],
  );

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST', body: {} });
    queryClient.setQueryData(['session'], null);
    queryClient.removeQueries({ queryKey: ['conversations'] });
    queryClient.removeQueries({ queryKey: ['conversation'] });
    queryClient.removeQueries({ queryKey: ['admin'] });
  }, [queryClient]);

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['session'] });
  }, [queryClient]);

  const value = useMemo<SessionValue>(
    () => ({
      user: session.data ?? null,
      isLoading: session.isLoading,
      error: (session.error as ApiError | null) ?? null,
      login,
      logout,
      refresh,
    }),
    [session.data, session.isLoading, session.error, login, logout, refresh],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used inside SessionProvider');
  return context;
}
