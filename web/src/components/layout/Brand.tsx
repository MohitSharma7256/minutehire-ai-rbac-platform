import { cn } from '../../lib/cn';

export function BrandMark({ className, tone = 'dark' }: { className?: string; tone?: 'dark' | 'light' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-[9px]',
        tone === 'dark' ? 'bg-night text-white' : 'bg-white/10 text-white',
        className ?? 'h-8 w-8',
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="h-[55%] w-[55%]" fill="none">
        <rect x="3" y="10" width="2.6" height="4" rx="1.3" fill="currentColor" />
        <rect x="7.6" y="6.5" width="2.6" height="11" rx="1.3" fill="currentColor" />
        <rect x="12.2" y="3.5" width="2.6" height="17" rx="1.3" fill="currentColor" opacity="0.9" />
        <rect x="16.8" y="7.5" width="2.6" height="9" rx="1.3" fill="currentColor" opacity="0.75" />
      </svg>
    </span>
  );
}

export function BrandWordmark({ tone = 'dark', compact = false }: { tone?: 'dark' | 'light'; compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <BrandMark tone={tone} />
      <span className={cn('flex items-baseline gap-1 font-semibold tracking-[-0.01em]', tone === 'dark' ? 'text-ink' : 'text-white')}>
        <span className="text-[15px]">MinuteHire</span>
        {!compact ? (
          <span
            className={cn(
              'rounded-[4px] px-1 py-[1px] text-[9.5px] font-semibold uppercase tracking-[0.08em]',
              tone === 'dark' ? 'bg-brand-soft text-brand-strong' : 'bg-white/15 text-white',
            )}
          >
            AI
          </span>
        ) : null}
      </span>
    </span>
  );
}
