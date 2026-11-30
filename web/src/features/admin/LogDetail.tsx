import { AlertTriangle, ArrowRight, Bot, Copy, User } from 'lucide-react';
import type { ActivityLog } from '../../types';
import { absoluteTime, relativeTime } from '../../lib/format';
import { CopyButton, RoleBadge, StatusPill } from '../../components/ui';
import { cn } from '../../lib/cn';

function MetaRow({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <dt className="shrink-0 text-[12px] text-muted">{label}</dt>
      <dd className={cn('min-w-0 text-right text-[12px] text-ink-2', mono && 'font-mono text-[11px]')}>{value}</dd>
    </div>
  );
}

export function LogDetail({ log }: { log: ActivityLog }) {
  return (
    <div className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill status={log.status} />
        {log.userRole ? <RoleBadge role={log.userRole} size="sm" /> : null}
        {log.source ? (
          <span className="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[11px] text-muted">
            {log.source === 'VOICE' ? 'Voice input' : 'Typed input'}
          </span>
        ) : null}
        <span className="font-mono text-[11px] text-subtle">{log.id.slice(0, 8)}</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <section className="rounded-[11px] border border-line bg-surface-2/50">
          <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
              <User className="h-3.5 w-3.5" aria-hidden />
              Request
            </span>
            {log.promptText ? <CopyButton value={log.promptText} label="Copy" /> : null}
          </header>
          <div className="max-h-[300px] overflow-y-auto px-3 py-3">
            {log.promptText ? (
              <p className="whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed text-ink-2">{log.promptText}</p>
            ) : (
              <p className="text-[12px] text-subtle">No request text recorded.</p>
            )}
          </div>
        </section>

        <section className="rounded-[11px] border border-line bg-surface-2/50">
          <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
              <Bot className="h-3.5 w-3.5" aria-hidden />
              Response
            </span>
            {log.responseText ? <CopyButton value={log.responseText} label="Copy" /> : null}
          </header>
          <div className="max-h-[300px] overflow-y-auto px-3 py-3">
            {log.responseText ? (
              <p className="whitespace-pre-wrap break-words text-[12.5px] leading-relaxed text-ink-2">{log.responseText}</p>
            ) : log.status === 'FAILED' ? (
              <div className="rounded-[8px] border border-danger/20 bg-danger-soft px-2.5 py-2">
                <p className="flex items-center gap-1.5 text-[12px] font-medium text-danger">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
                  {log.errorCode ?? 'AI request failed'}
                </p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-danger/80">
                  {log.errorMessage ?? 'No response was generated for this request.'}
                </p>
              </div>
            ) : (
              <p className="text-[12px] text-subtle">No response text recorded.</p>
            )}
          </div>
        </section>
      </div>

      <section className="rounded-[11px] border border-line">
        <header className="border-b border-line px-3 py-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">Metadata</span>
        </header>
        <dl className="divide-y divide-line/70 px-3 py-1">
          <MetaRow label="User" value={log.user.name ?? '—'} />
          <MetaRow label="Email" value={log.user.email} />
          <MetaRow label="Role" value={log.userRole ?? '—'} />
          <MetaRow label="Timestamp" value={`${absoluteTime(log.createdAt)} · ${relativeTime(log.createdAt)}`} />
          <MetaRow label="Processing time" value={log.latencyMs !== null ? `${log.latencyMs} ms` : '—'} />
          <MetaRow label="Provider" value={log.provider ?? '—'} />
          <MetaRow label="Model" value={log.model ?? '—'} mono />
          <MetaRow
            label="Tokens"
            value={log.tokensIn !== null || log.tokensOut !== null ? `${log.tokensIn ?? '—'} in / ${log.tokensOut ?? '—'} out` : '—'}
          />
          <MetaRow label="Conversation" value={log.conversationId ? log.conversationId.slice(0, 8) : '—'} mono />
          <MetaRow
            label="Request ID"
            value={
              <span className="inline-flex items-center gap-1">
                <span className="font-mono text-[10.5px]">{log.requestId ? log.requestId.slice(0, 8) : '—'}</span>
                {log.requestId ? (
                  <button
                    type="button"
                    aria-label="Copy request id"
                    onClick={() => navigator.clipboard.writeText(log.requestId ?? '')}
                    className="text-subtle hover:text-ink"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                ) : null}
              </span>
            }
          />
        </dl>
      </section>

      {log.conversationId ? (
        <p className="flex items-center gap-1.5 text-[11.5px] text-subtle">
          <ArrowRight className="h-3 w-3" aria-hidden />
          Administrators see the request/response pair only — full student or teacher transcripts are not exposed.
        </p>
      ) : null}
    </div>
  );
}
