import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { Role } from '../../types';

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  subject?: string | null;
  gradeLevel?: string | null;
  status: 'ACTIVE' | 'PENDING_VERIFICATION';
  emailVerified: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface InvitationRow {
  id: string;
  email: string;
  role: Role;
  subject?: string | null;
  status: 'PENDING' | 'USED' | 'EXPIRED';
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

export interface CreatedInvitation {
  id: string;
  token: string;
  email: string;
  role: Role;
  subject?: string | null;
  expiresAt: string;
  inviteUrl: string;
}

export function useAdminPeople() {
  return useQuery({
    queryKey: ['admin', 'people'],
    queryFn: async () => {
      const [users, invitations] = await Promise.all([
        api<AdminUserRow[]>('/admin/users'),
        api<InvitationRow[]>('/admin/invitations'),
      ]);
      return { users: users.data, invitations: invitations.data };
    },
    staleTime: 10_000,
  });
}

export function useProvisionUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      name: string;
      email: string;
      password: string;
      role: 'STUDENT' | 'TEACHER' | 'ADMIN';
      subject?: string;
      gradeLevel?: string;
    }) => (await api<{ user: AdminUserRow }>('/admin/users', { method: 'POST', body: input })).data.user,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'people'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
    },
  });
}

export function useCreateInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { email: string; subject?: string }) =>
      (await api<CreatedInvitation>('/admin/invitations', { method: 'POST', body: input })).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'people'] });
    },
  });
}

export function useAdminResetPassword() {
  return useMutation({
    mutationFn: async (input: { id: string; newPassword: string }) =>
      api(`/admin/users/${input.id}/reset-password`, {
        method: 'POST',
        body: { newPassword: input.newPassword },
      }),
  });
}

export function useRevokeInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => api(`/admin/invitations/${id}/revoke`, { method: 'POST', body: {} }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'people'] });
    },
  });
}
