import { useEffect, useRef, useState } from 'react';
import { ArrowDown, CircleAlert, Mic, RotateCcw, Volume2 } from 'lucide-react';
import { cn } from '../../lib/cn';
import { clockTime } from '../../lib/format';
import type { Message } from '../../types';
import { ErrorNote, Skeleton } from '../../components/ui';
import type { ApiError } from '../../lib/api';

interface PendingMessage {
  content: string;
  failed?: ApiError | null;
}

interface Props {
  messages: Message[];
  loading: boolean;
  pending: PendingMessage | null;
  thinking: boolean;
  onRetry: () => void;
  onReplay: (text: string) => void;
  emptyState?: React.ReactNode;
}

export function MessageList({ messages, loading, pending, thinking, onRetry, onReplay, emptyState }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);

  const total = messages.length + (pending ? 1 : 0);

  useEffect(() => {
    if (!atBottom) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [total, thinking, atBottom]);

  function onScroll() {
    const element = containerRef.current;
    if (!element) return;
    const distance = element.scrollHeight - element.scrollTop - element.clientHeight;
    setAtBottom(distance < 96);
  }

  if (loading) {
    return (
      <div className="flex-1 space-y-6 overflow-hidden px-4 py-6 sm:px-8">
        <div className="ml-auto max-w-[68%] space-y-2">
          <Skeleton className="ml-auto h-4 w-40" />
          <Skeleton className="ml-auto h-16 w-full rounded-[14px]" />
        </div>
        <div className="max-w-[74%] space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-24 w-full rounded-[14px]" />
        </div>
      </div>
    );
  }

  if (messages.length === 0 && !pending) {
    return <div className="flex-1 overflow-y-auto">{emptyState}</div>;
  }

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={containerRef}
        onScroll={onScroll}
        className="h-full overflow-y-auto px-4 py-6 sm:px-8"
        role="log"
        aria-live="polite"
        aria-label="Conversation messages"
      >
        <div className="mx-auto w-full max-w-[760px] space-y-5">
          {messages.map((message) => (
            <Bubble key={message.id} message={message} onReplay={onReplay} />
          ))}

          {pending ? (
            <div className="flex flex-col items-end gap-1.5 animate-fade-up">
              <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-[16px] rounded-br-[5px] bg-brand px-4 py-3 text-[14.5px] leading-relaxed text-white sm:max-w-[75%]">
                {pending.content}
              </div>
              {pending.failed ? (
                <div className="w-full max-w-[85%] sm:max-w-[75%]">
                  <ErrorNote
                    message={pending.failed.message}
                    code={pending.failed.code}
                    requestId={pending.failed.requestId}
                    onRetry={onRetry}
                    retryLabel="Retry"
                  />
                </div>
              ) : (
                <span className="pr-1 text-[10.5px] text-subtle">Sending…</span>
              )}
            </div>
          ) : null}

          {thinking ? (
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface-2">
                <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden />
              </div>
              <div className="thinking flex items-center gap-1 rounded-[14px] border border-line bg-surface-2 px-3.5 py-3">
                <span />
                <span />
                <span />
                <span className="sr-only">The assistant is thinking</span>
              </div>
            </div>
          ) : null}

          <div ref={bottomRef} className="h-1" />
        </div>
      </div>

      {!atBottom ? (
        <button
          type="button"
          onClick={() => {
            setAtBottom(true);
            bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
          }}
          className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11.5px] font-medium text-ink shadow-sm transition-colors hover:bg-surface-2"
        >
          <ArrowDown className="h-3 w-3" />
          Jump to latest
        </button>
      ) : null}
    </div>
  );
}

function Bubble({ message, onReplay }: { message: Message; onReplay: (text: string) => void }) {
  const isUser = message.role === 'USER';

  if (isUser) {
    return (
      <div className="flex flex-col items-end gap-1 animate-fade-up">
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-[16px] rounded-br-[5px] bg-brand px-4 py-3 text-[14.5px] leading-relaxed text-white sm:max-w-[75%]">
          {message.content}
        </div>
        <div className="flex items-center gap-1.5 pr-1 text-[10.5px] text-subtle">
          {message.source === 'VOICE' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-1.5 py-0.5">
              <Mic className="h-2.5 w-2.5" />
              voice
            </span>
          ) : null}
          {clockTime(message.createdAt)}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-2.5 animate-fade-up">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-night text-[10px] font-semibold text-white">
        AI
      </div>
      <div className="min-w-0 max-w-[88%] sm:max-w-[78%]">
        <div className="whitespace-pre-wrap break-words rounded-[16px] rounded-tl-[5px] border border-line bg-surface-2 px-4 py-3 text-[14.5px] leading-[1.62] text-ink">
          {message.content}
        </div>
        <div className="mt-1 flex items-center gap-2 pl-1 text-[10.5px] text-subtle">
          <span>{clockTime(message.createdAt)}</span>
          {message.latencyMs ? <span>· {message.latencyMs} ms</span> : null}
          {message.model ? <span className="hidden truncate sm:inline">· {message.model}</span> : null}
          <button
            type="button"
            onClick={() => onReplay(message.content)}
            className="ml-1 inline-flex items-center gap-1 rounded-[5px] px-1 py-0.5 transition-colors hover:bg-black/5 hover:text-ink"
            aria-label="Read this reply aloud"
          >
            <Volume2 className="h-3 w-3" />
            Replay
          </button>
        </div>
      </div>
    </div>
  );
}

export function ConversationError({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  return (
    <div className="px-4 pt-4 sm:px-8">
      <div className="mx-auto max-w-[760px]">
        <ErrorNote message={error.message} code={error.code} requestId={error.requestId} onRetry={onRetry} />
      </div>
    </div>
  );
}

export function InlineNotice({ children }: { children: React.ReactNode }) {
  return (
    <div className={cn('flex items-start gap-2 rounded-[9px] border border-line bg-surface-2 px-3 py-2 text-[12px] text-muted')}>
      <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
      <div className="flex-1">{children}</div>
      <RotateCcw className="hidden h-3 w-3" aria-hidden />
    </div>
  );
}
