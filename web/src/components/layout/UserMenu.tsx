import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, ChevronDown, LogOut, UserCog } from 'lucide-react';
import { useSession } from '../../providers/session';
import { RoleBadge } from '../ui';
import { ProfileModal } from './ProfileModal';
import { useToast } from '../toast';
import { initials } from '../../lib/format';
import { cn } from '../../lib/cn';

export function UserMenu() {
  const { user, logout } = useSession();
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  if (!user) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-2.5 transition-colors hover:border-line-strong"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-night text-[11px] font-semibold text-white">
          {initials(user.name)}
        </span>
        <span className="hidden text-[12.5px] font-medium text-ink sm:block">{user.name.split(' ')[0]}</span>
        <ChevronDown className={cn('h-3.5 w-3.5 text-subtle transition-transform', open && 'rotate-180')} />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-40 mt-2 w-60 overflow-hidden rounded-[12px] border border-line bg-surface shadow-md animate-fade-up"
        >
          <div className="border-b border-line px-3.5 py-3">
            <p className="truncate text-[13px] font-semibold text-ink">{user.name}</p>
            <p className="truncate text-[12px] text-muted">{user.email}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <RoleBadge role={user.role} size="sm" />
              {user.role === 'TEACHER' && user.subject ? (
                <span className="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[10.5px] font-medium text-muted">
                  {user.subject}
                </span>
              ) : null}
              {user.role === 'STUDENT' && user.gradeLevel ? (
                <span className="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[10.5px] font-medium text-muted">
                  {user.gradeLevel}
                </span>
              ) : null}
            </div>
          </div>
          <div className="p-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setProfileOpen(true);
              }}
              className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-left text-[13px] text-ink-2 transition-colors hover:bg-surface-2"
            >
              <UserCog className="h-4 w-4 text-muted" />
              Profile &amp; password
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                navigate('/swagger');
              }}
              className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-left text-[13px] text-ink-2 transition-colors hover:bg-surface-2"
            >
              <BookOpen className="h-4 w-4 text-muted" />
              API documentation
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await logout();
                  toast.info('Signed out');
                  navigate('/login', { replace: true });
                } catch {
                  toast.error('Could not sign out. Try again.');
                } finally {
                  setBusy(false);
                }
              }}
              className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-left text-[13px] text-danger transition-colors hover:bg-danger-soft disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" />
              {busy ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
      ) : null}

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  );
}
