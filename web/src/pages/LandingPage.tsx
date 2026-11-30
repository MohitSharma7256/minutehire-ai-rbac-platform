import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  Menu,
  MessagesSquare,
  Mic,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { BrandWordmark } from '../components/layout/Brand';

const NAV = [
  { label: 'Home', href: '#top' },
  { label: 'Features', href: '#features' },
  { label: 'How it works', href: '#how-it-works' },
];

const FEATURES = [
  {
    icon: MessagesSquare,
    title: 'AI-powered conversations',
    copy: 'A role-aware assistant answers in the shape each role needs — tutoring for students, planning for teachers. Every thread is saved and reloads intact.',
  },
  {
    icon: Mic,
    title: 'Voice interaction',
    copy: 'Speak your question in the browser, edit the transcript before sending, and optionally have the reply read back. Typing always works too.',
  },
  {
    icon: Users,
    title: 'Role-based workspaces',
    copy: 'Admin, teacher and student each land in their own workspace. Permissions are enforced by the API, not by hiding buttons.',
  },
  {
    icon: Activity,
    title: 'Activity monitoring',
    copy: 'Each AI attempt is logged server-side with the request, the response, latency and status — including failures — for administrators to audit.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure authentication',
    copy: 'Signed HttpOnly cookie sessions, password hashing, login rate limiting, ownership scoping on every conversation, and CSRF-safe mutations.',
  },
];

const STEPS = [
  {
    icon: LogIn,
    title: 'Sign in',
    copy: 'Use the credentials issued to you. One login page routes every role to the right workspace.',
  },
  {
    icon: LayoutDashboard,
    title: 'Open your workspace',
    copy: 'Admin, teacher or student tools — nothing you are not authorised to use ever loads.',
  },
  {
    icon: Mic,
    title: 'Speak or type',
    copy: 'Ask in your own words. Voice input becomes an editable transcript before it is sent.',
  },
  {
    icon: Sparkles,
    title: 'Get your answer',
    copy: 'A reply shaped for your role arrives in the thread, stays in your history, and is logged for audit.',
  },
];

const ROLES = [
  {
    role: 'Admin',
    icon: ShieldCheck,
    accent: 'text-admin',
    tint: 'bg-admin-soft border-admin/15',
    summary: 'Runs and audits the platform.',
    points: [
      'Database-driven analytics: volume, success rate, latency, role split',
      'Searchable, filterable activity log with full request/response detail',
      'A private AI assistant for drafting and platform questions',
      'Monitors interactions; cannot open another user’s private thread',
    ],
  },
  {
    role: 'Teacher',
    icon: Users,
    accent: 'text-teacher',
    tint: 'bg-teacher-soft border-teacher/15',
    summary: 'Plans and prepares lessons faster.',
    points: [
      'Lesson plans with objectives, timings and materials',
      'Differentiation ideas for mixed-ability classes',
      'Quick quiz and classroom activity drafts',
      'Voice or text, with a private conversation history',
    ],
  },
  {
    role: 'Student',
    icon: GraduationCap,
    accent: 'text-brand-strong',
    tint: 'bg-brand-soft border-brand/15',
    summary: 'Learns with a patient tutor.',
    points: [
      'Plain-language explanations with everyday examples',
      'Revision help and step-by-step practice',
      'Replies can be read aloud with the built-in voice',
      'History is private and belongs to that student only',
    ],
  },
];

function ProductPreview() {
  return (
    <div className="relative">
      <div
        className="pointer-events-none absolute -inset-4 rounded-[28px] bg-gradient-to-br from-brand-soft via-white/40 to-teacher-soft opacity-80 blur-2xl"
        aria-hidden
      />
      <div className="relative overflow-hidden rounded-[18px] border border-night-line bg-night shadow-lg">
        <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3">
          <span className="h-2 w-2 rounded-full bg-white/20" aria-hidden />
          <span className="h-2 w-2 rounded-full bg-white/15" aria-hidden />
          <span className="h-2 w-2 rounded-full bg-white/10" aria-hidden />
          <span className="ml-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
            Product preview
          </span>
          <span className="ml-auto rounded-full border border-white/15 px-2 py-0.5 text-[10.5px] text-white/60">
            Student workspace
          </span>
        </div>

        <div className="space-y-3 px-4 py-5 sm:px-5">
          <div className="flex justify-end">
            <p className="max-w-[85%] rounded-[12px] rounded-br-[4px] bg-brand px-3.5 py-2.5 text-[12.5px] leading-relaxed text-white">
              Explain photosynthesis with one everyday example.
            </p>
          </div>

          <div className="flex items-start gap-2">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-white">
              <Sparkles className="h-3 w-3" aria-hidden />
            </span>
            <div className="max-w-[88%] rounded-[12px] rounded-bl-[4px] border border-white/10 bg-white/[0.06] px-3.5 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-white/35">MinuteHire Tutor</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-white/80">
                Think of a plant as a kitchen that runs on light. It takes in water and carbon dioxide, uses sunlight as
                the energy source, and serves up sugar — with oxygen left over.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-[10px] border border-white/10 bg-white/[0.04] px-3 py-2">
            <span className="flex items-end gap-[3px]" aria-hidden>
              {[8, 14, 6, 11, 5].map((height, index) => (
                <span
                  key={index}
                  className="w-[3px] rounded-full bg-brand-ring/80"
                  style={{ height }}
                />
              ))}
            </span>
            <span className="text-[11.5px] text-white/55">Listening… speak your question</span>
            <span className="ml-auto text-[10.5px] text-white/30">edit before sending</span>
          </div>
        </div>

        <div className="border-t border-white/10 px-4 py-3">
          <div className="flex items-center gap-2 rounded-[10px] border border-white/10 bg-white/[0.04] px-3 py-1.5">
            <span className="text-[12px] text-white/35">Ask out loud or type…</span>
            <span className="ml-auto flex h-8 w-8 items-center justify-center rounded-[8px] bg-brand text-white">
              <Mic className="h-4 w-4" aria-hidden />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);

  // Pre-warm backend on landing page load so login feels instant.
  useEffect(() => {
    fetch('/api/v1/health', { method: 'GET', credentials: 'omit' }).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-canvas" id="top">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center gap-6 px-4 sm:px-6">
          <Link to="/" aria-label="MinuteHire AI home" className="shrink-0">
            <BrandWordmark />
          </Link>

          <nav className="hidden items-center gap-0.5 md:flex" aria-label="Primary">
            {NAV.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="rounded-[8px] px-3 py-1.5 text-[13px] font-medium text-muted transition-colors hover:bg-black/[0.04] hover:text-ink"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5">
            <Link
              to="/swagger"
              className="hidden items-center gap-1 rounded-[8px] px-2.5 py-1.5 text-[12.5px] text-subtle transition-colors hover:bg-black/[0.04] hover:text-ink lg:flex"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden />
              API documentation
            </Link>
            <Link
              to="/login"
              className="rounded-[8px] px-3 py-1.5 text-[13px] font-medium text-ink-2 transition-colors hover:bg-black/[0.04] hover:text-ink"
            >
              Login
            </Link>
            <button
              type="button"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen((value) => !value)}
              className="ml-0.5 rounded-[8px] p-2 text-ink-2 transition-colors hover:bg-black/5 md:hidden"
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <div id="mobile-nav" className="border-t border-line bg-surface md:hidden">
            <nav className="mx-auto flex w-full max-w-[1120px] flex-col px-4 py-2" aria-label="Mobile">
              {NAV.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="border-b border-line/70 py-2.5 text-[14px] font-medium text-ink-2 last:border-0"
                >
                  {item.label}
                </a>
              ))}
              <Link
                to="/swagger"
                onClick={() => setMenuOpen(false)}
                className="border-b border-line/70 py-2.5 text-[14px] font-medium text-ink-2 last:border-0"
              >
                API documentation
              </Link>
            </nav>
          </div>
        ) : null}
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto w-full max-w-[1120px] px-4 pb-14 pt-12 sm:px-6 sm:pt-16 lg:pb-20 lg:pt-20">
          <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[11.5px] font-medium text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-ok" aria-hidden />
                Voice-first AI · three role workspaces
              </span>
              <h1 className="mt-5 text-[38px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[52px]">
                Ask out loud.
                <br />
                Get an answer built
                <span className="relative ml-2 inline-block">
                  <span className="relative z-10">for your role.</span>
                  <span className="absolute inset-x-0 bottom-1 z-0 h-3 bg-brand-soft" aria-hidden />
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-[15.5px] leading-relaxed text-muted">
                MinuteHire AI is a voice and chat assistant for schools. Students get an explainer, teachers get a
                planning partner, and administrators get a real audit trail of every AI interaction.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to="/signup"
                  className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-brand px-5 text-[14px] font-medium text-white shadow-[0_10px_24px_-14px_rgba(79,70,229,0.9)] transition-colors hover:bg-brand-strong"
                >
                  Create an account
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
                <a
                  href="#features"
                  className="inline-flex h-11 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-4 text-[14px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface-2"
                >
                  Explore features
                  <ArrowUpRight className="h-3.5 w-3.5 text-muted" aria-hidden />
                </a>
              </div>

              <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-muted">
                {['Server-enforced RBAC', 'Saved conversation history', 'Audited AI calls'].map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-ok" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <ProductPreview />
          </div>
        </section>

        {/* Features */}
        <section id="features" className="border-y border-line bg-surface">
          <div className="mx-auto w-full max-w-[1120px] px-4 py-14 sm:px-6 sm:py-16">
            <div className="max-w-2xl">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-subtle">Features</p>
              <h2 className="mt-2 text-[26px] font-semibold tracking-[-0.02em] text-ink sm:text-[30px]">
                One assistant, five things it does properly
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                No chat widget bolted onto a dashboard — a working platform with real sessions, real storage and real
                logging behind it.
              </p>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <article
                  key={feature.title}
                  className="group rounded-[14px] border border-line bg-canvas/60 p-5 transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface hover:shadow-sm"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-line bg-surface text-ink-2">
                    <feature.icon className="h-4 w-4" aria-hidden />
                  </span>
                  <h3 className="mt-4 text-[14.5px] font-semibold text-ink">{feature.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{feature.copy}</p>
                </article>
              ))}
              <article className="flex flex-col justify-between rounded-[14px] border border-night-line bg-night p-5">
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white/40">
                    Try the real thing
                  </p>
                  <p className="mt-2 text-[15px] font-medium leading-snug text-white/90">
                    Sign in with an account issued to you and send one message — the dashboard updates from it.
                  </p>
                </div>
                <Link
                  to="/login"
                  className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-white/80 transition-colors hover:text-white"
                >
                  Go to sign in
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </article>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="mx-auto w-full max-w-[1120px] px-4 py-14 sm:px-6 sm:py-16">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-subtle">How it works</p>
              <h2 className="mt-2 text-[26px] font-semibold tracking-[-0.02em] text-ink sm:text-[30px]">
                Four steps, start to answer
              </h2>
            </div>
            <p className="max-w-sm text-[13px] text-muted">
              The same flow for every role; only the workspace and the assistant’s instructions change.
            </p>
          </div>

          <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => (
              <li key={step.title} className="rounded-[14px] border border-line bg-surface p-5">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-night text-[11px] font-semibold text-white">
                    {index + 1}
                  </span>
                  <step.icon className="h-4 w-4 text-subtle" aria-hidden />
                </div>
                <h3 className="mt-3 text-[14px] font-semibold text-ink">{step.title}</h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{step.copy}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Roles */}
        <section className="border-y border-line bg-surface">
          <div className="mx-auto w-full max-w-[1120px] px-4 py-14 sm:px-6 sm:py-16">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-subtle">Roles</p>
                <h2 className="mt-2 text-[26px] font-semibold tracking-[-0.02em] text-ink sm:text-[30px]">
                  What each role can actually do
                </h2>
              </div>
              <p className="max-w-sm text-[13px] text-muted">
                Access is checked on the server for every request, so the boundary holds even outside this interface.
              </p>
            </div>

            <div className="mt-8 grid gap-3 lg:grid-cols-3">
              {ROLES.map((role) => (
                <article key={role.role} className="rounded-[14px] border border-line bg-canvas/60 p-5">
                  <div className="flex items-center gap-2.5">
                    <span className={`flex h-9 w-9 items-center justify-center rounded-[10px] border ${role.tint}`}>
                      <role.icon className={`h-4 w-4 ${role.accent}`} aria-hidden />
                    </span>
                    <div>
                      <h3 className="text-[14.5px] font-semibold text-ink">{role.role}</h3>
                      <p className="text-[11.5px] text-muted">{role.summary}</p>
                    </div>
                  </div>
                  <ul className="mt-4 space-y-2">
                    {role.points.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-ink-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" aria-hidden />
                        {point}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-canvas">
        <div className="mx-auto w-full max-w-[1120px] px-4 py-12 sm:px-6">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.4fr]">
            <div>
              <BrandWordmark />
              <p className="mt-3 max-w-xs text-[12.5px] leading-relaxed text-muted">
                A voice and chat assistant for schools, with role-based workspaces and an auditable record of every AI
                interaction.
              </p>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-subtle">Product</h3>
              <ul className="mt-3 space-y-2 text-[13px] text-muted">
                <li>
                  <a href="#features" className="transition-colors hover:text-ink">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="transition-colors hover:text-ink">
                    How it works
                  </a>
                </li>
                <li>
                  <Link to="/login" className="transition-colors hover:text-ink">
                    Sign in
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-subtle">Developers</h3>
              <ul className="mt-3 space-y-2 text-[13px] text-muted">
                <li>
                  <Link to="/swagger" className="transition-colors hover:text-ink">
                    API documentation
                  </Link>
                </li>
                <li>
                  <a href="/api/v1/openapi.json" className="transition-colors hover:text-ink">
                    OpenAPI JSON
                  </a>
                </li>
                <li>
                  <Link to="/signup" className="transition-colors hover:text-ink">
                    Create an account
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-subtle">Privacy &amp; security</h3>
              <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
                Conversations are private to the account that created them and are never shown to other roles.
                Administrators see AI interactions through the audited activity log. Sessions use signed HttpOnly
                cookies, passwords are hashed with PBKDF2, and credentials are never included in this website.
              </p>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-[11.5px] text-subtle">
            <span>© 2026 MinuteHire AI. All rights reserved.</span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
              Server-enforced RBAC · HttpOnly sessions · Audited AI calls
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
