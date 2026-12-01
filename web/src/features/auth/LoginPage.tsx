import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck, GraduationCap, Users } from 'lucide-react';
import { BrandWordmark } from '../../components/layout/Brand';
import { Button, Field, Input, RoleBadge } from '../../components/ui';
import { useToast } from '../../components/toast';
import { HOME_BY_ROLE, useSession } from '../../providers/session';
import { ApiError } from '../../lib/api';
import { SocialAuthButtons } from './SocialAuthButtons';
import type { Role } from '../../types';

/**
 * Local-only convenience: quick-fill for the seeded accounts.
 * Vite replaces import.meta.env.DEV with false in production builds, so this
 * array is dropped from the deployed bundle and no password ships to users.
 * Evaluators receive credentials in the submission document instead.
 */
const DEV_ACCOUNTS: { role: Role; email: string; password: string; icon: typeof GraduationCap; note: string }[] =
  import.meta.env.DEV
    ? [
        { role: 'STUDENT', email: 'student@minutehire.ai', password: 'Student@MinuteHire2026', icon: GraduationCap, note: 'Voice tutor' },
        { role: 'TEACHER', email: 'teacher@minutehire.ai', password: 'Teacher@MinuteHire2026', icon: Users, note: 'Lesson planning' },
        { role: 'ADMIN', email: 'admin@minutehire.ai', password: 'Admin@MinuteHire2026', icon: ShieldCheck, note: 'Logs & analytics' },
      ]
    : [];

const SAFE_NEXT = /^\/(student|teacher|admin)(\/|\?|$)/;

/** Honours ?next= only when it points inside the signed-in role's own workspace. */
function resolveTarget(role: Role, next: string | null): string {
  const home = HOME_BY_ROLE[role];
  if (next && SAFE_NEXT.test(next) && (next === home || next.startsWith(`${home}/`) || next.startsWith(`${home}?`))) {
    return next;
  }
  return home;
}

export function LoginPage() {
  const { user, isLoading, login } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [touched, setTouched] = useState({ email: false, password: false });

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  // Pre-warm the backend as soon as the login page mounts.
  // Render free-tier services sleep after inactivity; this silent ping
  // wakes the server so it is ready by the time the user submits.
  useEffect(() => {
    fetch('/api/v1/health', { method: 'GET', credentials: 'omit' }).catch(() => {});
  }, []);

  if (!isLoading && user) {
    return <Navigate to={resolveTarget(user.role, params.get('next'))} replace />;
  }

  const emailError = touched.email && email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Enter a valid email address.' : null;
  const passwordError = touched.password && password.length > 0 && password.length < 8 ? 'Passwords are at least 8 characters.' : null;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setTouched({ email: true, password: true });
    setError(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
      setError({ message: 'Check your email and password, then try again.', code: 'VALIDATION_ERROR' });
      return;
    }

    setSubmitting(true);
    try {
      const signedIn = await login(email, password);
      toast.success(`Signed in as ${signedIn.role.toLowerCase()}`, `Welcome back, ${signedIn.name.split(' ')[0]}.`);
      navigate(resolveTarget(signedIn.role, params.get('next')), { replace: true });
    } catch (caught) {
      if (caught instanceof ApiError) {
        if (caught.code === 'RATE_LIMITED') {
          const seconds = Number(caught.extra.retryAfterSeconds ?? 60);
          setCooldown(Number.isFinite(seconds) ? seconds : 60);
        }
        setError({ message: caught.message, code: caught.code });
      } else {
        setError({ message: 'We could not reach the server. Try again.', code: 'NETWORK_ERROR' });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-canvas">
      {/* Brand panel */}
      <aside className="relative hidden w-[46%] max-w-[620px] flex-col justify-between overflow-hidden bg-night px-10 py-10 lg:flex">
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-60" aria-hidden />
        <div className="relative">
          <Link to="/" aria-label="Back to home">
            <BrandWordmark tone="light" />
          </Link>
          <h1 className="mt-14 max-w-[380px] text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-white">
            A conversation platform that remembers — and reports.
          </h1>
          <p className="mt-4 max-w-[340px] text-[14px] leading-relaxed text-white/55">
            Every role gets a private workspace: voice tutoring for students, lesson planning for teachers, and a dashboard plus assistant for administrators.
          </p>
        </div>

        <div className="relative space-y-3">
          {[
            { role: 'STUDENT' as Role, text: 'Speak or type — your tutor answers at your level.', icon: GraduationCap },
            { role: 'TEACHER' as Role, text: 'Plan lessons with a teaching-shaped assistant.', icon: Users },
            { role: 'ADMIN' as Role, text: 'Monitor every interaction, and draft with the assistant.', icon: ShieldCheck },
          ].map((item) => (
            <div key={item.role} className="flex items-start gap-3 rounded-[10px] border border-white/10 bg-white/[0.04] px-3.5 py-3">
              <item.icon className="mt-0.5 h-4 w-4 text-white/50" aria-hidden />
              <div>
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-white/40">{item.role}</p>
                <p className="mt-0.5 text-[13px] text-white/75">{item.text}</p>
              </div>
            </div>
          ))}
        </div>

        <p className="relative text-[11px] text-white/30">Server-enforced RBAC · HttpOnly sessions · Audited AI calls</p>
      </aside>

      {/* Form */}
      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[404px]">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <BrandWordmark />
            <Link to="/" className="text-[12.5px] text-muted hover:text-ink">
              Home
            </Link>
          </div>

          <div className="rounded-[16px] border border-line bg-surface p-6 shadow-xs sm:p-7">
            <div className="flex items-center justify-between">
              <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">Sign in</h2>
              <Link to="/" className="hidden items-center gap-1 text-[12.5px] text-muted transition-colors hover:text-ink sm:flex">
                <ArrowLeft className="h-3.5 w-3.5" />
                Home
              </Link>
            </div>
            <p className="mt-1 text-[13px] text-muted">Use your workspace credentials.</p>

            <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
              <Field label="Email" htmlFor="email" error={emailError}>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
                  <Input
                    id="email"
                    type="email"
                    name="email"
                    autoComplete="username"
                    inputMode="email"
                    placeholder="you@school.edu"
                    className="pl-9"
                    value={email}
                    invalid={Boolean(emailError)}
                    onChange={(event) => setEmail(event.target.value)}
                    onBlur={() => setTouched((state) => ({ ...state, email: true }))}
                    disabled={submitting}
                    required
                  />
                </div>
              </Field>

              <Field label="Password" htmlFor="password" error={passwordError}>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="pl-9 pr-10"
                    value={password}
                    invalid={Boolean(passwordError)}
                    onChange={(event) => setPassword(event.target.value)}
                    onBlur={() => setTouched((state) => ({ ...state, password: true }))}
                    disabled={submitting}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[6px] p-1.5 text-subtle transition-colors hover:bg-black/5 hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Field>

              {error ? (
                <div role="alert" className="rounded-[9px] border border-danger/20 bg-danger-soft px-3 py-2.5">
                  <p className="text-[12.5px] font-medium text-danger">
                    {error.message}
                    {cooldown > 0 ? ` Try again in ${cooldown}s.` : ''}
                  </p>
                  {error.code ? <p className="mt-0.5 font-mono text-[10.5px] text-danger/60">{error.code}</p> : null}
                </div>
              ) : null}

              <Button type="submit" className="w-full" size="lg" loading={submitting} disabled={cooldown > 0}>
                {submitting ? 'Signing in…' : cooldown > 0 ? `Please wait ${cooldown}s` : 'Sign in'}
              </Button>
            </form>

            <SocialAuthButtons disabled={submitting} verb="continue" />

            <p className="mt-4 text-center text-[12.5px] text-muted">
              New to MinuteHire AI?{' '}
              <Link to="/signup" className="font-medium text-brand-strong hover:underline">
                Create a student account
              </Link>
            </p>
            <p className="mt-1.5 text-center text-[11.5px] text-subtle">
              Forgot your password? Ask your administrator to reset it, or change it in your profile after signing in.
            </p>

            {DEV_ACCOUNTS.length > 0 ? (
              <div className="mt-6 border-t border-line pt-4">
                <div className="flex items-center justify-between">
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-subtle">
                    Development accounts
                  </p>
                  <p className="text-[11px] text-subtle">Fills the form</p>
                </div>
                <div className="mt-2.5 grid gap-1.5">
                  {DEV_ACCOUNTS.map((account) => (
                    <button
                      key={account.role}
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setEmail(account.email);
                        setPassword(account.password);
                        setTouched({ email: false, password: false });
                        setError(null);
                      }}
                      className="group flex items-center gap-2.5 rounded-[8px] border border-line bg-surface-2/60 px-2.5 py-2 text-left transition-colors hover:border-line-strong hover:bg-surface-2 disabled:opacity-60"
                    >
                      <account.icon className="h-3.5 w-3.5 text-muted" aria-hidden />
                      <RoleBadge role={account.role} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-[11.5px] text-muted">{account.note}</span>
                      <span className="text-[11px] font-medium text-brand-strong opacity-0 transition-opacity group-hover:opacity-100">
                        Use
                      </span>
                    </button>
                  ))}
                </div>
                <p className="mt-2.5 text-[11px] leading-relaxed text-subtle">
                  Local development only. This panel is not included in production builds.
                </p>
              </div>
            ) : (
              <div className="mt-6 border-t border-line pt-4">
                <p className="text-[11.5px] leading-relaxed text-subtle">
                  Students can create their own account. Teacher and admin accounts are issued by your school
                  administrator — those credentials are never shown on this page.
                </p>
              </div>
            )}
          </div>

          <p className="mt-4 text-center text-[11.5px] text-subtle">
            {isLoading ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : 'Sessions expire after 8 hours of inactivity.'}
          </p>
        </div>
      </div>
    </div>
  );
}
