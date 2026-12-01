import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, LayoutDashboard, Menu, Volume2, VolumeX } from 'lucide-react';
import { useSession } from '../../providers/session';
import { RoleBadge, IconButton, Switch } from '../ui';
import { BrandWordmark } from './Brand';
import { UserMenu } from './UserMenu';
import { cn } from '../../lib/cn';

interface ChatShellProps {
  title: string;
  subtitle?: string;
  rail?: ReactNode;
  children: ReactNode;
  onOpenRail?: () => void;
  ttsEnabled?: boolean;
  onTtsChange?: (value: boolean) => void;
}

export function ChatShell({ title, subtitle, rail, children, onOpenRail, ttsEnabled, onTtsChange }: ChatShellProps) {
  const { user } = useSession();
  if (!user) return null;

  const accent = user.role === 'TEACHER' ? 'bg-teacher-soft text-teacher border-teacher/20' : 'bg-brand-soft text-brand-strong border-brand/20';

  return (
    <div className="flex h-full min-h-screen flex-col bg-canvas">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-[1400px] items-center gap-3 px-3 sm:px-5">
          <Link to="/" className="shrink-0" aria-label="MinuteHire AI home">
            <BrandWordmark />
          </Link>

          <span className="hidden h-5 w-px bg-line sm:block" aria-hidden />

          <div className="flex min-w-0 items-center gap-2">
            <span className={cn('hidden items-center rounded-full border px-2 py-0.5 text-[11px] font-medium sm:inline-flex', accent)}>
              {title}
            </span>
            <span className="hidden truncate text-[12.5px] text-muted lg:block">{subtitle}</span>
          </div>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <div className="hidden sm:block">
              <RoleBadge role={user.role} size="sm" />
            </div>
            {onTtsChange !== undefined ? (
              <>
                <div className="hidden items-center gap-1.5 text-muted md:flex">
                  <Volume2 className="h-4 w-4" aria-hidden />
                  <Switch checked={Boolean(ttsEnabled)} onChange={onTtsChange} label="Read replies" />
                </div>
                <IconButton
                  label={ttsEnabled ? 'Mute voice replies' : 'Enable voice replies'}
                  onClick={() => onTtsChange(!ttsEnabled)}
                  className="md:hidden"
                  size="sm"
                >
                  {ttsEnabled ? <Volume2 className="h-4 w-4 text-brand-strong" /> : <VolumeX className="h-4 w-4 text-subtle" />}
                </IconButton>
              </>
            ) : null}
            {user.role === 'ADMIN' ? (
              <Link
                to="/admin"
                className="hidden items-center gap-1.5 rounded-[8px] px-2 py-1.5 text-[12.5px] font-medium text-muted transition-colors hover:bg-black/[0.04] hover:text-ink sm:flex"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Dashboard
              </Link>
            ) : null}
            <Link
              to="/swagger"
              className="hidden items-center gap-1.5 rounded-[8px] px-2 py-1.5 text-[12.5px] font-medium text-muted transition-colors hover:bg-black/[0.04] hover:text-ink sm:flex"
            >
              <BookOpen className="h-3.5 w-3.5" />
              API
            </Link>
            {onOpenRail ? (
              <IconButton label="Open conversations" onClick={onOpenRail} className="lg:hidden" size="sm">
                <Menu className="h-4 w-4" />
              </IconButton>
            ) : null}
            <UserMenu />
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1400px] flex-1 gap-4 overflow-hidden px-0 py-0 sm:px-4 sm:py-4">
        {rail ? (
          <aside className="hidden w-[286px] shrink-0 flex-col overflow-hidden rounded-[14px] border border-line bg-surface lg:flex">
            {rail}
          </aside>
        ) : null}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden border-0 border-line bg-surface sm:rounded-[14px] sm:border">
          {children}
        </main>
      </div>
    </div>
  );
}
