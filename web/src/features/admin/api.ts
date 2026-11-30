import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { ActivityLog, Analytics, Pagination } from '../../types';

export function useAdminStats(days: number) {
  return useQuery({
    queryKey: ['admin', 'stats', days],
    queryFn: async () => (await api<Analytics>(`/admin/stats?days=${days}`)).data,
    staleTime: 20_000,
  });
}

export interface LogQuery {
  page: number;
  pageSize: number;
  role: string;
  status: string;
  q: string;
  range: string;
  sort: 'newest' | 'oldest';
}

function fromForRange(range: string): string | null {
  const now = Date.now();
  const day = 86_400_000;
  if (range === '24h') return new Date(now - day).toISOString();
  if (range === '7d') return new Date(now - 7 * day).toISOString();
  if (range === '30d') return new Date(now - 30 * day).toISOString();
  return null;
}

export function useAdminLogs(query: LogQuery) {
  return useQuery({
    queryKey: ['admin', 'logs', query],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('page', String(query.page));
      params.set('pageSize', String(query.pageSize));
      if (query.role) params.set('role', query.role);
      if (query.status) params.set('status', query.status);
      if (query.q.trim()) params.set('q', query.q.trim());
      if (query.sort === 'oldest') params.set('sort', 'oldest');
      const from = fromForRange(query.range);
      if (from) params.set('from', from);

      const response = await api<ActivityLog[]>(`/admin/logs?${params.toString()}`);
      const pagination = (response.meta?.pagination as Pagination | undefined) ?? {
        page: query.page,
        pageSize: query.pageSize,
        total: response.data.length,
        totalPages: 1,
      };
      return { rows: response.data, pagination };
    },
    placeholderData: (previous) => previous,
  });
}

export function useAdminLog(id: string | null) {
  return useQuery({
    queryKey: ['admin', 'log', id],
    enabled: Boolean(id),
    queryFn: async () => (await api<ActivityLog>(`/admin/logs/${id}`)).data,
  });
}
