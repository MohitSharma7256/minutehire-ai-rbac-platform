import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button, RoleBadge } from '../components/ui';
import { BrandWordmark } from '../components/layout/Brand';
import { HOME_BY_ROLE, useSession } from '../providers/session';

export function ForbiddenPage() {
  const { user, logout } = useSession();
  const navigate = useNavigate();
  const home = user ? HOME_BY_ROLE[user.role] : '/login';

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 w-full max-w-[1120px] items-center justify-between px-4 sm:px-6">
          <Link to="/">
            <BrandWordmark />
          </Link>
          <span className="text-[12px] text-muted">403 · Forbidden</span>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-[460px] text-center">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-[14px] border border-danger/20 bg-danger-soft text-danger">
            <ShieldAlert className="h-5 w-5" aria-hidden />
          </div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">This area is for a different role</h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
            Your session is valid, but your role does not include this workspace. Role permissions are enforced by the
            API as well as the interface.
          </p>

          {user ? (
            <div className="mt-4 inline-flex items-center gap-2 rounded-[9px] border border-line bg-surface px-3 py-1.5">
              <span className="text-[12px] text-muted">Signed in as</span>
              <span className="text-[12px] font-medium text-ink">{user.email}</span>
              <RoleBadge role={user.role} size="sm" />
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <Button onClick={() => navigate(home)}>{user ? 'Go to my workspace' : 'Sign in'}</Button>
            {user ? (
              <Button
                variant="secondary"
                onClick={async () => {
                  await logout();
                  navigate('/login', { replace: true });
                }}
              >
                Sign out
              </Button>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}
