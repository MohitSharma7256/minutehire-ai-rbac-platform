import { forwardRef, useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { cn } from '../lib/cn';
import type { Role } from '../types';

/* ------------------------------- Button ------------------------------- */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'night';
type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-brand text-white hover:bg-brand-strong shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_8px_20px_-12px_rgba(79,70,229,0.9)]',
  secondary: 'bg-surface text-ink border border-line hover:border-line-strong hover:bg-surface-2',
  ghost: 'text-muted hover:text-ink hover:bg-black/[0.045]',
  danger: 'bg-danger text-white hover:brightness-95',
  night: 'bg-white text-night hover:bg-white/90',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-[8px]',
  md: 'h-10 px-4 text-sm gap-2 rounded-[9px]',
  lg: 'h-12 px-6 text-[15px] gap-2 rounded-[10px]',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'primary', size = 'md', loading, icon, children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex select-none items-center justify-center font-medium transition-[background-color,color,border-color,box-shadow,transform] duration-150 active:translate-y-[0.5px] disabled:pointer-events-none disabled:opacity-50',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
});

export const IconButton = forwardRef<HTMLButtonElement, ButtonProps & { label: string }>(function IconButton(
  { className, label, children, variant = 'ghost', size = 'md', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex items-center justify-center rounded-[9px] transition-colors duration-150 disabled:opacity-40',
        BUTTON_VARIANTS[variant],
        size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-9 w-9',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
});

/* -------------------------------- Fields ------------------------------- */

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-[13px] font-medium text-ink-2">
        {label}
      </label>
      {children}
      {error ? (
        <p className="flex items-start gap-1.5 text-[12.5px] text-danger">
          <AlertCircle className="mt-[1px] h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p className="text-[12.5px] text-subtle">{hint}</p>
      ) : null}
    </div>
  );
}

const controlBase =
  'w-full rounded-[9px] border bg-surface text-[14.5px] text-ink placeholder:text-subtle transition-[border-color,box-shadow] duration-150 focus:outline-none focus-visible:outline-none disabled:opacity-60';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ className, invalid, ...props }, ref) {
    return (
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(
          controlBase,
          'h-11 px-3.5',
          invalid
            ? 'border-danger/60 bg-danger-soft/40 focus:border-danger focus:shadow-[0_0_0_3px_rgba(194,38,27,0.12)]'
            : 'border-line focus:border-brand-ring focus:shadow-[0_0_0_3px_rgba(79,70,229,0.12)]',
          className,
        )}
        {...props}
      />
    );
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(
          controlBase,
          'resize-none border-line px-3.5 py-3 leading-relaxed focus:border-brand-ring focus:shadow-[0_0_0_3px_rgba(79,70,229,0.12)]',
          className,
        )}
        {...props}
      />
    );
  },
);

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'h-9 rounded-[8px] border border-line bg-surface px-2.5 text-[13px] font-medium text-ink-2 transition-colors hover:border-line-strong focus:border-brand-ring focus:outline-none',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

/* -------------------------------- Surface ------------------------------ */

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  // min-w-0 keeps an auto-sized grid/flex track from expanding to a nowrap
  // child's max-content width on narrow viewports.
  return <div className={cn('min-w-0 rounded-[14px] border border-line bg-surface', className)}>{children}</div>;
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
      <div className="min-w-0">
        <h3 className="truncate text-[14px] font-semibold text-ink">{title}</h3>
        {subtitle ? <p className="mt-0.5 text-[12.5px] text-muted">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

/* -------------------------------- Badges ------------------------------- */

const ROLE_STYLES: Record<Role, string> = {
  ADMIN: 'bg-admin-soft text-admin border-admin/15',
  TEACHER: 'bg-teacher-soft text-teacher border-teacher/15',
  STUDENT: 'bg-student-soft text-student border-student/15',
};

export function RoleBadge({ role, size = 'md' }: { role: Role; size?: 'sm' | 'md' }) {
  const label = role.charAt(0) + role.slice(1).toLowerCase();
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-medium',
        ROLE_STYLES[role],
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-[11.5px]',
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}

export function StatusPill({ status }: { status: 'SUCCESS' | 'FAILED' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11.5px] font-medium',
        status === 'SUCCESS'
          ? 'border-ok/15 bg-ok-soft text-ok'
          : 'border-danger/15 bg-danger-soft text-danger',
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', status === 'SUCCESS' ? 'bg-ok' : 'bg-danger')} aria-hidden />
      {status === 'SUCCESS' ? 'Success' : 'Failed'}
    </span>
  );
}

export function Chip({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'brand' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
        tone === 'brand' ? 'border-brand/20 bg-brand-soft text-brand-strong' : 'border-line bg-surface-2 text-muted',
      )}
    >
      {children}
    </span>
  );
}

/* -------------------------------- States ------------------------------- */

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-4 w-4 animate-spin text-muted', className)} aria-hidden />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      {icon ? (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-[14px] border border-line bg-surface-2 text-muted">
          {icon}
        </div>
      ) : null}
      <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
      {description ? <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorNote({
  message,
  code,
  requestId,
  onRetry,
  retryLabel = 'Try again',
  className,
}: {
  message: string;
  code?: string;
  requestId?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn('flex items-start gap-3 rounded-[10px] border border-danger/20 bg-danger-soft px-3.5 py-3', className)}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-danger">{message}</p>
        {code || requestId ? (
          <p className="mt-1 font-mono text-[11px] text-danger/70">
            {code}
            {requestId ? ` · ${requestId.slice(0, 8)}` : ''}
          </p>
        ) : null}
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-[7px] border border-danger/25 bg-white/70 px-2.5 py-1 text-[12px] font-medium text-danger transition-colors hover:bg-white"
        >
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}

/* ------------------------------- Overlays ------------------------------ */

function useEscape(onClose: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose, active]);
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  useEscape(onClose, open);
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <div className="absolute inset-0 bg-night/45 backdrop-blur-[2px] animate-fade" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 w-full max-w-md overflow-hidden rounded-[16px] border border-line bg-surface shadow-lg animate-fade-up"
      >
        <div className="flex items-start justify-between gap-4 px-5 pt-5">
          <div>
            <h2 className="text-[16px] font-semibold text-ink">{title}</h2>
            {description ? <p className="mt-1 text-[13px] leading-relaxed text-muted">{description}</p> : null}
          </div>
          <IconButton label="Close" onClick={onClose} size="sm">
            <X className="h-4 w-4" />
          </IconButton>
        </div>
        {children ? <div className="px-5 py-4">{children}</div> : null}
        {footer ? <div className="flex justify-end gap-2 border-t border-line bg-surface-2 px-5 py-3.5">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  useEscape(onClose, open);
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-night/40 backdrop-blur-[2px] animate-fade" onClick={onClose} aria-hidden />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="absolute inset-y-0 right-0 flex w-full max-w-[520px] flex-col border-l border-line bg-surface shadow-lg animate-slide-in"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold text-ink">{title}</h2>
            {subtitle ? <p className="mt-0.5 truncate text-[12.5px] text-muted">{subtitle}</p> : null}
          </div>
          <div className="flex items-center gap-1">
            {actions}
            <IconButton label="Close panel" onClick={onClose} size="sm">
              <X className="h-4 w-4" />
            </IconButton>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </aside>
    </div>,
    document.body,
  );
}

/* ------------------------------ Pagination ----------------------------- */

export function Pagination({
  page,
  totalPages,
  total,
  pageSize,
  onPage,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPage: (page: number) => void;
}) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[12.5px] text-muted">
      <p>
        Showing <span className="font-medium text-ink-2">{from}</span>–<span className="font-medium text-ink-2">{to}</span> of{' '}
        <span className="font-medium text-ink-2">{total}</span>
      </p>
      <div className="flex items-center gap-1">
        <IconButton label="Previous page" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="h-4 w-4" />
        </IconButton>
        <span className="px-2 font-medium text-ink-2">
          {page} / {Math.max(1, totalPages)}
        </span>
        <IconButton label="Next page" size="sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
          <ChevronRight className="h-4 w-4" />
        </IconButton>
      </div>
    </div>
  );
}

/* ------------------------------ Segmented ------------------------------ */

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex rounded-[9px] border border-line bg-surface-2 p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'rounded-[7px] px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-150',
            value === option.value ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/* -------------------------------- Switch ------------------------------- */

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative h-[22px] w-[38px] shrink-0 rounded-full border transition-colors duration-200',
          checked ? 'border-brand bg-brand' : 'border-line-strong bg-line',
        )}
      >
        <span
          className={cn(
            'absolute top-[2px] h-[16px] w-[16px] rounded-full bg-white shadow-xs transition-[left] duration-200',
            checked ? 'left-[19px]' : 'left-[2px]',
          )}
        />
      </button>
      <label htmlFor={id} className="cursor-pointer select-none text-[12.5px] font-medium text-muted">
        {label}
      </label>
    </div>
  );
}

/* ------------------------------ Copy button ---------------------------- */

export function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const timer = useRef<number | null>(null);
  const [copied, setCopied] = useStateSafe(false);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          timer.current = window.setTimeout(() => setCopied(false), 1600);
        } catch {
          setCopied(false);
        }
      }}
      className="rounded-[6px] px-1.5 py-0.5 text-[11px] font-medium text-muted transition-colors hover:bg-black/5 hover:text-ink"
    >
      {copied ? 'Copied' : label}
    </button>
  );
}

/* Small helper to avoid importing useState twice in this file. */
import { useState as useStateReact } from 'react';
function useStateSafe<T>(initial: T) {
  const [value, setValue] = useStateReact<T>(initial);
  return [value, setValue] as const;
}
