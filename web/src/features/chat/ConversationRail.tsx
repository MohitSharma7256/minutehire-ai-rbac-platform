import { useState } from 'react';
import { MessageSquarePlus, MoreHorizontal, Pencil, Plus, Trash2, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { relativeTime, truncate } from '../../lib/format';
import type { Conversation } from '../../types';
import { IconButton, Skeleton } from '../../components/ui';

interface Props {
  conversations: Conversation[];
  activeId: string | null;
  loading: boolean;
  creating?: boolean;
  onSelect: (id: string) => void;
  onNew: () => void;
  onRename: (conversation: Conversation) => void;
  onDelete: (conversation: Conversation) => void;
  onClose?: () => void;
}

export function ConversationRail({ conversations, activeId, loading, creating, onSelect, onNew, onRename, onDelete, onClose }: Props) {
  const [menuFor, setMenuFor] = useState<string | null>(null);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-line px-3 py-3">
        <button
          type="button"
          onClick={onNew}
          disabled={creating}
          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[8px] bg-ink px-3 text-[12.5px] font-medium text-white transition-colors hover:bg-ink-2 disabled:opacity-60"
        >
          <Plus className="h-3.5 w-3.5" />
          {creating ? 'Starting…' : 'New conversation'}
        </button>
        {onClose ? (
          <IconButton label="Close conversations" onClick={onClose} size="sm" className="lg:hidden">
            <X className="h-4 w-4" />
          </IconButton>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {loading ? (
          <div className="space-y-2 p-1">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="space-y-1.5 rounded-[9px] p-2">
                <Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="h-2.5 w-3/5" />
              </div>
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <MessageSquarePlus className="mx-auto h-5 w-5 text-subtle" aria-hidden />
            <p className="mt-2 text-[12.5px] font-medium text-ink-2">No conversations yet</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted">Start one and press the mic to ask out loud.</p>
          </div>
        ) : (
          <ul className="space-y-0.5">
            {conversations.map((conversation) => {
              const active = conversation.id === activeId;
              return (
                <li key={conversation.id} className="relative">
                  <button
                    type="button"
                    onClick={() => onSelect(conversation.id)}
                    className={cn(
                      'group flex w-full items-start gap-2 rounded-[9px] px-2.5 py-2 text-left transition-colors',
                      active ? 'bg-brand-soft' : 'hover:bg-surface-2',
                    )}
                    aria-current={active ? 'page' : undefined}
                  >
                    <span
                      className={cn('mt-[3px] h-6 w-[2px] shrink-0 rounded-full', active ? 'bg-brand' : 'bg-transparent')}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={cn('truncate text-[12.5px] font-medium', active ? 'text-brand-strong' : 'text-ink')}>
                          {truncate(conversation.title, 34)}
                        </span>
                        <span className="shrink-0 text-[10.5px] text-subtle">{relativeTime(conversation.updatedAt)}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-[11.5px] text-muted">
                        {conversation.preview ? truncate(conversation.preview, 46) : 'No messages yet'}
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-label={`Actions for ${conversation.title}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      setMenuFor((current) => (current === conversation.id ? null : conversation.id));
                    }}
                    className={cn(
                      'absolute right-1.5 top-1.5 rounded-[6px] p-1 text-subtle transition-opacity hover:bg-black/5 hover:text-ink',
                      menuFor === conversation.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100',
                    )}
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </button>

                  {menuFor === conversation.id ? (
                    <div className="absolute right-2 top-8 z-20 w-36 overflow-hidden rounded-[9px] border border-line bg-surface shadow-md">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuFor(null);
                          onRename(conversation);
                        }}
                        className="flex w-full items-center gap-2 px-2.5 py-2 text-left text-[12.5px] text-ink-2 hover:bg-surface-2"
                      >
                        <Pencil className="h-3.5 w-3.5 text-muted" />
                        Rename
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuFor(null);
                          onDelete(conversation);
                        }}
                        className="flex w-full items-center gap-2 px-2.5 py-2 text-left text-[12.5px] text-danger hover:bg-danger-soft"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
