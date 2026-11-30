import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, FilterX, Search, SlidersHorizontal } from 'lucide-react';
import { AdminShell } from '../../components/layout/AdminShell';
import {
  Button,
  Card,
  Drawer,
  EmptyState,
  ErrorNote,
  IconButton,
  Pagination,
  RoleBadge,
  Select,
  Skeleton,
  StatusPill,
} from '../../components/ui';
import { LogDetail } from './LogDetail';
import { useAdminLog, useAdminLogs, type LogQuery } from './api';
import { ApiError } from '../../lib/api';
import { absoluteTime, initials, relativeTime, truncate } from '../../lib/format';
import { cn } from '../../lib/cn';

const PAGE_SIZE = 20;

export function AdminLogsPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();

  const query: LogQuery = {
    page: Math.max(1, Number(params.get('page') ?? 1) || 1),
    pageSize: PAGE_SIZE,
    role: params.get('role') ?? '',
    status: params.get('status') ?? '',
    q: params.get('q') ?? '',
    range: params.get('range') ?? 'all',
    sort: (params.get('sort') as 'newest' | 'oldest') ?? 'newest',
  };

  const [searchDraft, setSearchDraft] = useState(query.q);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    setSearchDraft(query.q);
  }, [query.q]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchDraft === query.q) return;
      const next = new URLSearchParams(params);
      if (searchDraft.trim()) next.set('q', searchDraft.trim());
      else next.delete('q');
      next.set('page', '1');
      setParams(next, { replace: true });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchDraft, query.q, params, setParams]);

  const logs = useAdminLogs(query);
  const detail = useAdminLog(selectedId);

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setParams(next, { replace: true });
  }

  const filtersActive = Boolean(query.role || query.status || query.q || query.range !== 'all');

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-ink">Activity log</h1>
          <p className="mt-1 text-[13px] text-muted">
            One record per AI attempt — request, response, latency and status. Failures are recorded too.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<ArrowUpRight className="h-3.5 w-3.5" />}
            onClick={() => navigate('/admin')}
          >
            Overview
          </Button>
        </div>
      </div>

      <Card className="mt-5 overflow-visible">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle" aria-hidden />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Search user, prompt or response…"
              aria-label="Search activity logs"
              className="h-9 w-full rounded-[8px] border border-line bg-surface pl-8 pr-3 text-[12.5px] text-ink placeholder:text-subtle focus:border-brand-ring focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-subtle" aria-hidden />
            <Select aria-label="Filter by role" value={query.role} onChange={(event) => update('role', event.target.value)}>
              <option value="">All roles</option>
              <option value="STUDENT">Students</option>
              <option value="TEACHER">Teachers</option>
              <option value="ADMIN">Admins</option>
            </Select>
            <Select aria-label="Filter by status" value={query.status} onChange={(event) => update('status', event.target.value)}>
              <option value="">Any status</option>
              <option value="SUCCESS">Success</option>
              <option value="FAILED">Failed</option>
            </Select>
            <Select aria-label="Filter by date range" value={query.range} onChange={(event) => update('range', event.target.value)}>
              <option value="all">All time</option>
              <option value="24h">Last 24 hours</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </Select>
            <Select aria-label="Sort order" value={query.sort} onChange={(event) => update('sort', event.target.value)}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </Select>
            {filtersActive ? (
              <IconButton label="Clear filters" size="sm" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
                <FilterX className="h-3.5 w-3.5" />
              </IconButton>
            ) : null}
          </div>
        </div>

        <div className="flex items-center justify-between border-b border-line bg-surface-2/50 px-4 py-2 text-[11.5px] text-muted">
          <span>
            {logs.data ? (
              <>
                <span className="font-medium text-ink">{logs.data.pagination.total}</span> interactions
                {filtersActive ? ' match these filters' : ' recorded'}
              </>
            ) : (
              'Loading…'
            )}
          </span>
          {logs.isFetching && !logs.isLoading ? <span className="text-subtle">Refreshing…</span> : null}
        </div>

        {logs.isError ? (
          <div className="p-4">
            <ErrorNote
              message={logs.error instanceof ApiError ? logs.error.message : 'Could not load activity logs.'}
              code={logs.error instanceof ApiError ? logs.error.code : undefined}
              onRetry={() => void logs.refetch()}
            />
          </div>
        ) : logs.isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : logs.data && logs.data.rows.length === 0 ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title={filtersActive ? 'No interactions match these filters' : 'No interactions recorded yet'}
            description={
              filtersActive
                ? 'Try a wider date range, a different role, or clear the search box.'
                : 'Sign in as the student or teacher account and send one message — it will appear here immediately.'
            }
            action={
              filtersActive ? (
                <Button variant="secondary" size="sm" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
                  Clear filters
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-line bg-surface-2/40 text-[10.5px] uppercase tracking-[0.07em] text-subtle">
                    <th className="px-4 py-2 font-semibold">User</th>
                    <th className="px-3 py-2 font-semibold">Role</th>
                    <th className="px-3 py-2 font-semibold">Interaction</th>
                    <th className="px-3 py-2 font-semibold">Request / response</th>
                    <th className="px-3 py-2 font-semibold">Timestamp</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {(logs.data?.rows ?? []).map((log) => (
                    <tr
                      key={log.id}
                      tabIndex={0}
                      role="button"
                      aria-label={`Open interaction by ${log.user.email}`}
                      onClick={() => setSelectedId(log.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setSelectedId(log.id);
                        }
                      }}
                      className="group cursor-pointer border-b border-line/70 align-top transition-colors last:border-0 hover:bg-surface-2/70 focus-visible:bg-surface-2"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[10px] font-semibold text-muted">
                            {initials(log.user.name ?? log.user.email)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[12.5px] font-medium text-ink">{log.user.name ?? 'Unknown'}</p>
                            <p className="truncate text-[11px] text-subtle">{log.user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">{log.userRole ? <RoleBadge role={log.userRole} size="sm" /> : '—'}</td>
                      <td className="max-w-[220px] px-3 py-3">
                        <p className="truncate text-[12.5px] text-ink-2">{truncate(log.promptText, 64)}</p>
                        <p className="mt-0.5 text-[10.5px] text-subtle">
                          {log.source === 'VOICE' ? 'Voice' : 'Text'}
                          {log.latencyMs !== null ? ` · ${log.latencyMs} ms` : ''}
                        </p>
                      </td>
                      <td className="max-w-[240px] px-3 py-3">
                        <p className="truncate text-[11.5px] text-muted">{truncate(log.responseText ?? log.errorMessage, 72)}</p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <p className="font-mono text-[11px] text-ink-2">{absoluteTime(log.createdAt)}</p>
                        <p className="text-[10.5px] text-subtle">{relativeTime(log.createdAt)}</p>
                      </td>
                      <td className="px-3 py-3">
                        <StatusPill status={log.status} />
                      </td>
                      <td className="px-3 py-3">
                        <ArrowUpRight className="h-3.5 w-3.5 text-subtle opacity-0 transition-opacity group-hover:opacity-100" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="divide-y divide-line lg:hidden">
              {(logs.data?.rows ?? []).map((log) => (
                <li key={log.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(log.id)}
                    className="w-full px-4 py-3 text-left transition-colors hover:bg-surface-2/70"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[12.5px] font-medium text-ink">{log.user.name ?? log.user.email}</span>
                      <StatusPill status={log.status} />
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-[12px] text-ink-2">{truncate(log.promptText, 120)}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px] text-subtle">
                      {log.userRole ? <RoleBadge role={log.userRole} size="sm" /> : null}
                      <span>{relativeTime(log.createdAt)}</span>
                      {log.latencyMs !== null ? <span>· {log.latencyMs} ms</span> : null}
                      {log.source ? <span>· {log.source === 'VOICE' ? 'voice' : 'text'}</span> : null}
                    </div>
                  </button>
                </li>
              ))}
            </ul>

            {logs.data ? (
              <Pagination
                page={logs.data.pagination.page}
                totalPages={logs.data.pagination.totalPages}
                total={logs.data.pagination.total}
                pageSize={logs.data.pagination.pageSize}
                onPage={(page) => update('page', String(page))}
              />
            ) : null}
          </>
        )}
      </Card>

      <p className={cn('mt-3 text-[11.5px] text-subtle')}>
        Logs are written by the server during the AI request, not reported by the browser — and they are never edited.
      </p>

      <Drawer
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        title={detail.data ? `Interaction · ${detail.data.status.toLowerCase()}` : 'Interaction'}
        subtitle={detail.data ? `${detail.data.user.name ?? detail.data.user.email} · ${relativeTime(detail.data.createdAt)}` : 'Loading record…'}
      >
        {detail.isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ) : detail.isError ? (
          <div className="p-5">
            <ErrorNote
              message={detail.error instanceof ApiError ? detail.error.message : 'Could not load this interaction.'}
              onRetry={() => void detail.refetch()}
            />
          </div>
        ) : detail.data ? (
          <LogDetail log={detail.data} />
        ) : null}
      </Drawer>
    </AdminShell>
  );
}
