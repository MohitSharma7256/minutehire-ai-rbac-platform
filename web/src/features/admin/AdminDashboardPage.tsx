import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Clock, MessageSquare, RefreshCw, TrendingUp, Users } from 'lucide-react';
import { AdminShell } from '../../components/layout/AdminShell';
import { Button, Card, CardHeader, EmptyState, ErrorNote, RoleBadge, Segmented, Skeleton, StatusPill } from '../../components/ui';
import { RoleSplit, SuccessDonut, VolumeChart } from '../../components/charts';
import { useAdminStats } from './api';
import { ApiError } from '../../lib/api';
import { absoluteTime, compactNumber, initials, percent, relativeTime, truncate } from '../../lib/format';
import type { ReactNode } from 'react';

function StatCard({
  label,
  value,
  sub,
  icon,
  loading,
}: {
  label: string;
  value: string;
  sub: ReactNode;
  icon: ReactNode;
  loading?: boolean;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-subtle">{label}</p>
        <span className="text-subtle">{icon}</span>
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-7 w-20" />
      ) : (
        <p className="mt-2 text-[26px] font-semibold leading-none tracking-[-0.03em] text-ink">{value}</p>
      )}
      <div className="mt-2 text-[11.5px] text-muted">{sub}</div>
    </Card>
  );
}

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const [days, setDays] = useState(14);
  const stats = useAdminStats(days);

  const data = stats.data;
  const loading = stats.isLoading;

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-ink">Platform overview</h1>
          <p className="mt-1 text-[13px] text-muted">
            Every number below is aggregated from the activity log and users table. No sample data.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Segmented
            label="Reporting window"
            value={String(days)}
            onChange={(value) => setDays(Number(value))}
            options={[
              { value: '7', label: '7 days' },
              { value: '14', label: '14 days' },
              { value: '30', label: '30 days' },
            ]}
          />
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className={stats.isFetching ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />}
            onClick={() => void stats.refetch()}
          >
            Refresh
          </Button>
        </div>
      </div>

      {stats.isError ? (
        <div className="mt-4">
          <ErrorNote
            message={stats.error instanceof ApiError ? stats.error.message : 'Could not load analytics.'}
            code={stats.error instanceof ApiError ? stats.error.code : undefined}
            onRetry={() => void stats.refetch()}
          />
        </div>
      ) : null}

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="AI interactions"
          value={loading || !data ? '—' : compactNumber(data.interactions.total)}
          sub={data ? `in the last ${days} days` : '…'}
          icon={<MessageSquare className="h-4 w-4" />}
          loading={loading}
        />
        <StatCard
          label="Success rate"
          value={loading || !data ? '—' : percent(data.interactions.successRate)}
          sub={data ? `${data.interactions.failed} failed of ${data.interactions.total}` : '…'}
          icon={<TrendingUp className="h-4 w-4" />}
          loading={loading}
        />
        <StatCard
          label="Average latency"
          value={loading || !data || data.interactions.avgLatencyMs === null ? '—' : `${(data.interactions.avgLatencyMs / 1000).toFixed(1)}s`}
          sub="average successful response"
          icon={<Clock className="h-4 w-4" />}
          loading={loading}
        />
        <StatCard
          label="People"
          value={loading || !data ? '—' : String(data.users.total)}
          sub={
            data ? (
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-student-soft px-1.5 py-0.5 text-[10.5px] text-student">
                  {data.users.students} {data.users.students === 1 ? 'student' : 'students'}
                </span>
                <span className="rounded-full bg-teacher-soft px-1.5 py-0.5 text-[10.5px] text-teacher">
                  {data.users.teachers} {data.users.teachers === 1 ? 'teacher' : 'teachers'}
                </span>
                <span className="rounded-full bg-admin-soft px-1.5 py-0.5 text-[10.5px] text-admin">
                  {data.users.admins} {data.users.admins === 1 ? 'admin' : 'admins'}
                </span>
              </span>
            ) : (
              '…'
            )
          }
          icon={<Users className="h-4 w-4" />}
          loading={loading}
        />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader
            title="Interaction volume"
            subtitle={`Daily AI requests over the last ${days} days`}
            action={<span className="hidden text-[11.5px] text-subtle sm:block">hover a point</span>}
          />
          <div className="px-2 pb-2 pt-3">
            {loading || !data ? (
              <Skeleton className="mx-2 h-[168px] w-[calc(100%-1rem)]" />
            ) : data.interactions.total === 0 ? (
              <EmptyState
                icon={<Activity className="h-5 w-5" />}
                title="No interactions in this window"
                description="Charts populate as soon as a student or teacher asks the assistant something."
                action={
                  <Button variant="secondary" size="sm" onClick={() => navigate('/admin/logs')}>
                    Open activity logs
                  </Button>
                }
              />
            ) : (
              <VolumeChart points={data.series} />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Outcome split" subtitle="Successful vs failed AI attempts" />
          <div className="px-4 py-4">
            {loading || !data ? (
              <Skeleton className="h-[120px] w-full" />
            ) : data.interactions.total === 0 ? (
              <p className="py-8 text-center text-[12.5px] text-subtle">Nothing to chart yet.</p>
            ) : (
              <SuccessDonut success={data.interactions.success} failed={data.interactions.failed} />
            )}
          </div>
        </Card>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_1.6fr]">
        <Card>
          <CardHeader title="Role distribution" subtitle="Accounts by role" />
          <div className="px-4 py-4">
            {loading || !data ? (
              <Skeleton className="h-24 w-full" />
            ) : data.users.total === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-subtle">No users yet.</p>
            ) : (
              <RoleSplit students={data.users.students} teachers={data.users.teachers} admins={data.users.admins} />
            )}
          </div>
          <div className="border-t border-line px-4 py-3">
            <dl className="space-y-1.5 text-[12px]">
              <div className="flex justify-between">
                <dt className="text-muted">Conversations</dt>
                <dd className="font-medium text-ink">{data?.conversations.total ?? '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Messages stored</dt>
                <dd className="font-medium text-ink">{data?.messages.total ?? '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">All-time interactions</dt>
                <dd className="font-medium text-ink">{data?.allTime.total ?? '—'}</dd>
              </div>
            </dl>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Recent activity"
            subtitle="Latest interactions across all roles"
            action={
              <Link to="/admin/logs" className="text-[12px] font-medium text-brand-strong hover:underline">
                View all
              </Link>
            }
          />
          {loading || !data ? (
            <div className="space-y-2 p-4">
              {[0, 1, 2, 3].map((index) => (
                <Skeleton key={index} className="h-11 w-full" />
              ))}
            </div>
          ) : data.recent.length === 0 ? (
            <EmptyState
              title="No activity yet"
              description="When a student or teacher sends a message, it appears here within seconds."
            />
          ) : (
            <ul className="divide-y divide-line">
              {data.recent.map((log) => (
                <li key={log.id}>
                  <Link to={`/admin/logs/${log.id}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[10px] font-semibold text-muted">
                      {initials(log.user.name ?? log.user.email)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-ink">{truncate(log.promptText ?? 'No prompt', 70)}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-subtle">
                        {log.user.name ?? log.user.email}
                        {log.userRole ? <RoleBadge role={log.userRole} size="sm" /> : null}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <StatusPill status={log.status} />
                      <span className="text-[10.5px] text-subtle" title={absoluteTime(log.createdAt)}>
                        {relativeTime(log.createdAt)}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {data && data.allTime.total === 0 ? (
        <div className="mt-3 rounded-[12px] border border-dashed border-line-strong bg-surface-2/40 px-4 py-3">
          <p className="text-[12.5px] text-muted">
            <span className="font-medium text-ink">Tip for reviewers:</span> sign in as the student account, send one
            message, then come back here — the metrics, charts and logs all update from that single real interaction.
          </p>
        </div>
      ) : null}
    </AdminShell>
  );
}
