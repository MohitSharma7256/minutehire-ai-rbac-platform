import { Link, useNavigate } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '../components/ui';
import { BrandWordmark } from '../components/layout/Brand';
import { HOME_BY_ROLE, useSession } from '../providers/session';

export function NotFoundPage() {
  const { user } = useSession();
  const navigate = useNavigate();
  const home = user ? HOME_BY_ROLE[user.role] : '/';

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 w-full max-w-[1120px] items-center justify-between px-4 sm:px-6">
          <Link to="/">
            <BrandWordmark />
          </Link>
          <span className="text-[12px] text-muted">404</span>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="max-w-[420px] text-center">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-[14px] border border-line bg-surface text-muted">
            <Compass className="h-5 w-5" aria-hidden />
          </div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">Page not found</h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
            The page you were looking for does not exist, or it moved.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Button onClick={() => navigate(home)}>{user ? 'Go to my workspace' : 'Back to home'}</Button>
            <Button variant="secondary" onClick={() => navigate('/swagger')}>
              API docs
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
