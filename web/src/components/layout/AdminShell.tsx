import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Activity, BookOpen, LayoutDashboard, Menu, Sparkles, Users, X } from 'lucide-react';
import { RoleBadge, IconButton } from '../ui';
import { BrandWordmark } from './Brand';
import { UserMenu } from './UserMenu';
import { useSession } from '../../providers/session';
import { cn } from '../../lib/cn';

const NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/assistant', label: 'AI assistant', icon: Sparkles, end: false },
  { to: '/admin/people', label: 'People', icon: Users, end: false },
  { to: '/admin/logs', label: 'Activity logs', icon: Activity, end: false },
  { to: '/swagger', label: 'API docs', icon: BookOpen, end: false, external: true },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  if (!user) return null;

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 px-3" aria-label="Admin navigation">
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-[13px] font-medium transition-colors',
              isActive ? 'bg-white/10 text-white' : 'text-white/55 hover:bg-white/[0.06] hover:text-white/90',
            )
          }
        >
          <item.icon className="h-4 w-4" aria-hidden />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-canvas">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-[236px] flex-col bg-night lg:flex">
        <div className="flex h-14 items-center px-4">
          <Link to="/admin" aria-label="MinuteHire AI admin">
            <BrandWordmark tone="light" />
          </Link>
        </div>
        <div className="mx-4 mb-4 mt-1 rounded-[10px] border border-white/10 bg-white/[0.04] px-3 py-2.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-white/40">Workspace</p>
          <p className="mt-0.5 text-[13px] font-medium text-white">Administration</p>
        </div>
        {nav}
        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[10.5px] font-semibold text-white">
              {user.name.slice(0, 1)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-medium text-white">{user.name}</p>
              <p className="truncate text-[10.5px] text-white/40">{user.email}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile sheet */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-night/50 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} aria-hidden />
          <div className="absolute inset-y-0 left-0 flex w-[248px] flex-col bg-night animate-slide-in">
            <div className="flex h-14 items-center justify-between px-4">
              <BrandWordmark tone="light" />
              <IconButton label="Close navigation" onClick={() => setMobileOpen(false)} className="text-white/60 hover:bg-white/10 hover:text-white">
                <X className="h-4 w-4" />
              </IconButton>
            </div>
            {nav}
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-[236px]">
        <header className="sticky top-0 z-30 border-b border-line bg-canvas/85 backdrop-blur-md">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
            <IconButton label="Open navigation" onClick={() => setMobileOpen(true)} className="lg:hidden" size="sm">
              <Menu className="h-4 w-4" />
            </IconButton>
            <div className="flex items-center gap-2">
              <RoleBadge role={user.role} size="sm" />
              <span className="hidden text-[12.5px] text-muted sm:block">Administration workspace</span>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <UserMenu />
            </div>
          </div>
        </header>
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-7">
          <div className="mx-auto w-full max-w-[1180px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
