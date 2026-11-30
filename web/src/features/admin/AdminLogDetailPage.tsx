import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { AdminShell } from '../../components/layout/AdminShell';
import { Button, Card, ErrorNote, Skeleton } from '../../components/ui';
import { LogDetail } from './LogDetail';
import { useAdminLog } from './api';
import { ApiError } from '../../lib/api';

export function AdminLogDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const log = useAdminLog(id ?? null);

  return (
    <AdminShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link
            to="/admin/logs"
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface px-2.5 py-1.5 text-[12.5px] font-medium text-ink-2 transition-colors hover:bg-surface-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Activity log
          </Link>
          <span className="text-[12px] text-subtle">/</span>
          <span className="font-mono text-[11.5px] text-muted">{id?.slice(0, 8)}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          icon={<ExternalLink className="h-3.5 w-3.5" />}
          onClick={() => navigate('/admin')}
        >
          Overview
        </Button>
      </div>

      <h1 className="mt-4 text-[24px] font-semibold tracking-[-0.02em] text-ink">Interaction detail</h1>
      <p className="mt-1 text-[13px] text-muted">
        The exact request sent to the model and the exact response returned, captured server-side.
      </p>

      <Card className="mt-5">
        {log.isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-6 w-40" />
            <div className="grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-44 w-full" />
              <Skeleton className="h-44 w-full" />
            </div>
            <Skeleton className="h-3 w-2/3" />
          </div>
        ) : log.isError || !log.data ? (
          <div className="p-5">
            <ErrorNote
              message={log.error instanceof ApiError ? log.error.message : 'This interaction could not be found.'}
              code={log.error instanceof ApiError ? log.error.code : undefined}
              onRetry={() => void log.refetch()}
            />
          </div>
        ) : (
          <LogDetail log={log.data} />
        )}
      </Card>
    </AdminShell>
  );
}
