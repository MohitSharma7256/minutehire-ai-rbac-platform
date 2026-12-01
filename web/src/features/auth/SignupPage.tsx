import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { BrandWordmark } from '../../components/layout/Brand';
import { Button, ErrorNote, Field, Input, Skeleton } from '../../components/ui';
import { useSession } from '../../providers/session';
import { api, ApiError, type FieldIssue } from '../../lib/api';
import { SocialAuthButtons } from './SocialAuthButtons';
import type { Role, User } from '../../types';

/* ------------------------------- helpers ------------------------------- */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PASSWORD_RULES: { key: string; label: string; test: (value: string) => boolean }[] = [
  { key: 'length', label: 'At least 10 characters', test: (value) => value.length >= 10 },
  { key: 'lower', label: 'One lowercase letter', test: (value) => /[a-z]/.test(value) },
  { key: 'upper', label: 'One uppercase letter', test: (value) => /[A-Z]/.test(value) },
  { key: 'digit', label: 'One number', test: (value) => /[0-9]/.test(value) },
];

function passwordError(value: string): string | null {
  if (!value) return 'Choose a password.';
  const missing = PASSWORD_RULES.filter((rule) => !rule.test(value)).map((rule) => rule.label.toLowerCase());
  if (!missing.length) return null;
  return `Password needs: ${missing.join(', ')}.`;
}

function issueFor(details: FieldIssue[] | undefined, field: string): string | null {
  return details?.find((issue) => issue.field === field)?.message ?? null;
}

/** Cleared field errors are stored as '' — treat them as absent, not as a message. */
function serverMessage(value: string | undefined): string | null {
  return value && value.trim() ? value : null;
}

type RegistrationSuccess = {
  user: User;
  verificationRequired: boolean;
  verificationSent: boolean;
  expiresIn: number;
};

/* -------------------------------- layout ------------------------------- */

function SignupLayout({
  title,
  subtitle,
  asideTitle,
  asideCopy,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  asideTitle: string;
  asideCopy: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-canvas">
      <aside className="relative hidden w-[46%] max-w-[620px] flex-col justify-between overflow-hidden bg-night px-10 py-10 lg:flex">
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-60" aria-hidden />
        <div className="relative">
          <Link to="/" aria-label="Back to home">
            <BrandWordmark tone="light" />
          </Link>
          <h1 className="mt-14 max-w-[380px] text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-white">
            {asideTitle}
          </h1>
          <p className="mt-4 max-w-[340px] text-[14px] leading-relaxed text-white/55">{asideCopy}</p>
        </div>

        <ul className="relative space-y-2.5">
          {[
            'A private workspace with a tutor that answers at your level',
            'Voice or text — speak your question and edit it before sending',
            'Your conversation history is yours alone; nobody else can open it',
            'Server-enforced permissions on every request, not just hidden buttons',
          ].map((item) => (
            <li key={item} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-white/70">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/35" aria-hidden />
              {item}
            </li>
          ))}
        </ul>

        <p className="relative text-[11px] text-white/30">
          PBKDF2 password hashing · HttpOnly sessions · Audited sign-ups
        </p>
      </aside>

      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[440px]">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <BrandWordmark />
            <Link to="/" className="text-[12.5px] text-muted hover:text-ink">
              Home
            </Link>
          </div>

          <div className="rounded-[16px] border border-line bg-surface p-6 shadow-xs sm:p-7">
            <div className="flex items-center justify-between">
              <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">{title}</h2>
              <Link
                to="/login"
                className="hidden items-center gap-1 text-[12.5px] text-muted transition-colors hover:text-ink sm:flex"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                Sign in
              </Link>
            </div>
            <p className="mt-1 text-[13px] text-muted">{subtitle}</p>

            <div className="mt-6">{children}</div>
          </div>

          <div className="mt-4 text-center text-[12.5px] text-muted">{footer}</div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- controls ------------------------------ */

function PasswordInput({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
  autoComplete,
  disabled,
  placeholder = '••••••••',
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string | null;
  autoComplete: string;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <Field label={label} htmlFor={id} error={error}>
      <div className="relative">
        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
        <Input
          id={id}
          name={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          className="pl-9 pr-11"
          value={value}
          invalid={Boolean(error)}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          disabled={disabled}
          required
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[6px] p-1.5 text-subtle transition-colors hover:bg-black/5 hover:text-ink"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </Field>
  );
}

function PasswordRules({ password }: { password: string }) {
  const passed = PASSWORD_RULES.filter((rule) => rule.test(password)).length;
  const tone = passed === PASSWORD_RULES.length ? 'bg-ok' : passed >= 2 ? 'bg-brand' : 'bg-line-strong';
  return (
    <div className="space-y-2" aria-live="polite">
      <div className="flex items-center gap-2">
        <div className="flex h-1 flex-1 gap-1" aria-hidden>
          {PASSWORD_RULES.map((rule) => (
            <span
              key={rule.key}
              className={`h-1 flex-1 rounded-full transition-colors ${rule.test(password) ? tone : 'bg-line'}`}
            />
          ))}
        </div>
        <span className="text-[11px] text-subtle">
          {passed === 0 ? 'Strength' : passed === PASSWORD_RULES.length ? 'Strong' : passed >= 2 ? 'Improving' : 'Weak'}
        </span>
      </div>
      <ul className="grid gap-1 text-[11.5px] sm:grid-cols-2">
        {PASSWORD_RULES.map((rule) => {
          const done = rule.test(password);
          return (
            <li key={rule.key} className={done ? 'flex items-center gap-1.5 text-ok' : 'flex items-center gap-1.5 text-subtle'}>
              {done ? <Check className="h-3 w-3" aria-hidden /> : <X className="h-3 w-3" aria-hidden />}
              {rule.label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function TermsField({
  checked,
  onChange,
  error,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  error?: string | null;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor="terms" className="flex cursor-pointer items-start gap-2.5 text-[12.5px] leading-relaxed text-muted">
        <input
          id="terms"
          name="terms"
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          aria-invalid={error ? true : undefined}
          className="mt-0.5 h-4 w-4 shrink-0 rounded-[4px] border-line-strong accent-brand"
        />
        <span>
          I agree to the terms of use and understand that my conversations are stored so this account can reload its
          history.
        </span>
      </label>
      {error ? <p className="pl-6 text-[12.5px] text-danger">{error}</p> : null}
    </div>
  );
}

/* ----------------------------- student signup -------------------------- */

export function SignupPage() {
  const { user, isLoading, refresh } = useSession();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [touched, setTouched] = useState({ fullName: false, email: false, password: false, confirmPassword: false });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [created, setCreated] = useState<RegistrationSuccess | null>(null);

  if (!isLoading && user) return <Navigate to={`/${user.role.toLowerCase()}`} replace />;

  const nameError =
    serverMessage(fieldErrors.fullName) ??
    (touched.fullName && fullName.trim().length < 2 ? 'Enter your full name.' : null);
  const emailError =
    serverMessage(fieldErrors.email) ??
    (touched.email && !EMAIL_RE.test(email) ? 'Enter a valid email address.' : null);
  const passwordErrorValue =
    serverMessage(fieldErrors.password) ?? (touched.password ? passwordError(password) : null);
  const confirmError =
    serverMessage(fieldErrors.confirmPassword) ??
    (touched.confirmPassword && password !== confirmPassword ? 'Passwords do not match.' : null);
  const termsError = serverMessage(fieldErrors.termsAccepted);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    const nextErrors: Record<string, string> = {};
    if (fullName.trim().length < 2) nextErrors.fullName = 'Enter your full name.';
    if (!EMAIL_RE.test(email)) nextErrors.email = 'Enter a valid email address.';
    const weak = passwordError(password);
    if (weak) nextErrors.password = weak;
    if (password !== confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.';
    if (!terms) nextErrors.termsAccepted = 'Accept the terms to create an account.';
    setTouched({ fullName: true, email: true, password: true, confirmPassword: true });

    if (Object.keys(nextErrors).length) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const response = await api<RegistrationSuccess>('/auth/register', {
        method: 'POST',
        body: {
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          confirmPassword,
          termsAccepted: true,
        },
      });
      if (response.data.verificationRequired) {
        setCreated(response.data);
      } else {
        await refresh();
        navigate('/student', { replace: true });
      }
    } catch (caught) {
      if (caught instanceof ApiError) {
        const mapped: Record<string, string> = {
          email: issueFor(caught.details, 'email') ?? '',
          password: issueFor(caught.details, 'password') ?? '',
          confirmPassword: issueFor(caught.details, 'confirmPassword') ?? '',
          fullName: issueFor(caught.details, 'fullName') ?? '',
        };
        for (const [key, value] of Object.entries(mapped)) if (!value) delete mapped[key];
        setFieldErrors(mapped);
        setError(caught.message);
      } else {
        setError('We could not reach the server. Check your connection and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (created) {
    return (
      <SignupLayout
        title="Check your inbox"
        subtitle="One more step to activate your account."
        asideTitle="Almost there."
        asideCopy="Your account exists but stays locked until you confirm your email address."
        footer={
          <Link to="/login" className="font-medium text-brand-strong hover:underline">
            Back to sign in
          </Link>
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-[10px] border border-ok/25 bg-ok-soft px-3.5 py-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden />
            <div>
              <p className="text-[13px] font-medium text-ok">Account created for {created.user.email}</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ok/80">
                {created.verificationSent
                  ? 'We sent a verification link that expires in 24 hours.'
                  : 'We could not deliver the verification email yet. Sign in and request another one.'}
              </p>
            </div>
          </div>
          <p className="text-[12.5px] leading-relaxed text-muted">
            Open the link in that email to activate the account, then sign in with the password you just chose.
          </p>
          <Link
            to="/login"
            className="inline-flex h-10 w-full items-center justify-center rounded-[9px] border border-line bg-surface text-[14px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface-2"
          >
            Go to sign in
          </Link>
        </div>
      </SignupLayout>
    );
  }

  return (
    <SignupLayout
      title="Create your account"
      subtitle="Student accounts are open to everyone. Teachers and admins are invited by a school administrator."
      asideTitle="Your own tutor, your own history."
      asideCopy="Create a student account and get a patient assistant that explains at your level — by voice or by text."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-strong hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="Full name" htmlFor="fullName" error={nameError}>
          <div className="relative">
            <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
            <Input
              id="fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              placeholder="Jamie Rivera"
              className="pl-9"
              value={fullName}
              invalid={Boolean(nameError)}
              onChange={(event) => setFullName(event.target.value)}
              onBlur={() => setTouched((state) => ({ ...state, fullName: true }))}
              disabled={submitting}
              required
            />
          </div>
        </Field>

        <Field label="Email" htmlFor="email" error={emailError} hint="Use the address you want your work tied to.">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
            <Input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@school.edu"
              className="pl-9"
              value={email}
              invalid={Boolean(emailError)}
              onChange={(event) => {
                setEmail(event.target.value);
                setFieldErrors((current) => ({ ...current, email: '' }));
              }}
              onBlur={() => setTouched((state) => ({ ...state, email: true }))}
              disabled={submitting}
              required
            />
          </div>
        </Field>

        <div className="space-y-2">
          <PasswordInput
            id="password"
            label="Password"
            value={password}
            onChange={(value) => {
              setPassword(value);
              setFieldErrors((current) => ({ ...current, password: '' }));
            }}
            onBlur={() => setTouched((state) => ({ ...state, password: true }))}
            error={passwordErrorValue}
            autoComplete="new-password"
            disabled={submitting}
          />
          <PasswordRules password={password} />
        </div>

        <PasswordInput
          id="confirmPassword"
          label="Confirm password"
          value={confirmPassword}
          onChange={(value) => {
            setConfirmPassword(value);
            setFieldErrors((current) => ({ ...current, confirmPassword: '' }));
          }}
          onBlur={() => setTouched((state) => ({ ...state, confirmPassword: true }))}
          error={confirmError}
          autoComplete="new-password"
          disabled={submitting}
        />

        <TermsField
          checked={terms}
          onChange={(value) => {
            setTerms(value);
            setFieldErrors((current) => ({ ...current, termsAccepted: '' }));
          }}
          error={termsError}
          disabled={submitting}
        />

        {error ? <ErrorNote message={error} /> : null}

        <Button type="submit" className="w-full" size="lg" loading={submitting}>
          {submitting ? 'Creating account…' : 'Create student account'}
        </Button>

        <p className="flex items-center justify-center gap-1.5 text-center text-[11.5px] text-subtle">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
          Passwords are hashed with PBKDF2. The server assigns the student role.
        </p>
      </form>

      <SocialAuthButtons disabled={submitting} verb="sign up" />
    </SignupLayout>
  );
}

/* --------------------------- invitation signup ------------------------- */

interface InvitationView {
  email: string;
  role: Role;
  subject?: string | null;
  expiresAt: string;
}

export function InvitationSignupPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { isLoading: sessionLoading, user, refresh } = useSession();
  const navigate = useNavigate();

  const invitation = useQuery({
    queryKey: ['invitation', token],
    enabled: token.length >= 16,
    retry: false,
    queryFn: async () => (await api<InvitationView>(`/auth/invitations/${encodeURIComponent(token)}`)).data,
  });

  const [fullName, setFullName] = useState('');
  const [subject, setSubject] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (invitation.data?.subject) {
      setSubject((current) => current || invitation.data?.subject || '');
    }
  }, [invitation.data?.subject]);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [touched, setTouched] = useState({ fullName: false, password: false, confirmPassword: false });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const invitationError =
    invitation.error instanceof ApiError ? invitation.error.message : invitation.error ? 'This invitation could not be checked.' : null;
  const expiresLabel = useMemo(
    () => (invitation.data ? new Date(invitation.data.expiresAt).toLocaleDateString(undefined, { dateStyle: 'medium' }) : ''),
    [invitation.data],
  );

  if (!sessionLoading && user) return <Navigate to={`/${user.role.toLowerCase()}`} replace />;

  const nameError =
    serverMessage(fieldErrors.fullName) ??
    (touched.fullName && fullName.trim().length < 2 ? 'Enter your full name.' : null);
  const passwordErrorValue =
    serverMessage(fieldErrors.password) ?? (touched.password ? passwordError(password) : null);
  const confirmError =
    serverMessage(fieldErrors.confirmPassword) ??
    (touched.confirmPassword && password !== confirmPassword ? 'Passwords do not match.' : null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    const nextErrors: Record<string, string> = {};
    if (fullName.trim().length < 2) nextErrors.fullName = 'Enter your full name.';
    const weak = passwordError(password);
    if (weak) nextErrors.password = weak;
    if (password !== confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.';
    if (!terms) nextErrors.termsAccepted = 'Accept the terms to create an account.';
    setTouched({ fullName: true, password: true, confirmPassword: true });

    if (Object.keys(nextErrors).length) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await api<RegistrationSuccess>('/auth/register/invitation', {
        method: 'POST',
        body: {
          token,
          fullName: fullName.trim(),
          ...(subject.trim() ? { subject: subject.trim() } : {}),
          password,
          confirmPassword,
          termsAccepted: true,
        },
      });
      await refresh();
      navigate('/teacher', { replace: true });
    } catch (caught) {
      if (caught instanceof ApiError) {
        const mapped: Record<string, string> = {
          password: issueFor(caught.details, 'password') ?? '',
          confirmPassword: issueFor(caught.details, 'confirmPassword') ?? '',
          fullName: issueFor(caught.details, 'fullName') ?? '',
        };
        for (const [key, value] of Object.entries(mapped)) if (!value) delete mapped[key];
        setFieldErrors(mapped);
        setError(caught.message);
      } else {
        setError('We could not reach the server. Check your connection and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const shell = (children: ReactNode) => (
    <SignupLayout
      title="Accept invitation"
      subtitle="You were invited to teach on MinuteHire AI."
      asideTitle="Teaching, with less admin."
      asideCopy="Lesson planning, differentiation and quiz drafts in a private workspace — plus an assistant that speaks your subject."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-strong hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {children}
    </SignupLayout>
  );

  if (!token || token.length < 16) {
    return shell(
      <div className="space-y-4">
        <ErrorNote message="This invitation link is incomplete. Open the exact link from your invitation email." />
        <Link to="/login" className="text-[13px] font-medium text-brand-strong hover:underline">
          Back to sign in
        </Link>
      </div>,
    );
  }

  if (invitation.isLoading) {
    return shell(
      <div className="space-y-3">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <p className="flex items-center gap-2 text-[12.5px] text-subtle">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Checking your invitation…
        </p>
      </div>,
    );
  }

  if (invitationError) {
    return shell(
      <div className="space-y-4">
        <ErrorNote message={invitationError} />
        <p className="text-[12.5px] leading-relaxed text-muted">
          Invitations are single-use and expire after seven days. Ask your administrator to issue a new one.
        </p>
        <Link to="/login" className="text-[13px] font-medium text-brand-strong hover:underline">
          Back to sign in
        </Link>
      </div>,
    );
  }

  return shell(
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="rounded-[9px] border border-line bg-surface-2 px-3.5 py-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-subtle">Invited address</p>
        <p className="mt-0.5 truncate text-[13.5px] font-medium text-ink">{invitation.data?.email}</p>
        <p className="mt-1 text-[11.5px] text-subtle">
          Teacher account · invitation valid until {expiresLabel}
        </p>
      </div>

      <Field label="Full name" htmlFor="fullName" error={nameError}>
        <div className="relative">
          <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
          <Input
            id="fullName"
            name="fullName"
            type="text"
            autoComplete="name"
            placeholder="Dana Whitfield"
            className="pl-9"
            value={fullName}
            invalid={Boolean(nameError)}
            onChange={(event) => setFullName(event.target.value)}
            onBlur={() => setTouched((state) => ({ ...state, fullName: true }))}
            disabled={submitting}
            required
          />
        </div>
      </Field>

      <Field
        label="Teaching subject / specialty"
        htmlFor="invite-signup-subject"
        hint="The AI assistant adapts lesson plans and quizzes to this subject."
      >
        <Input
          id="invite-signup-subject"
          name="subject"
          type="text"
          placeholder="e.g. Biology, Physics, Computer Science"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          disabled={submitting}
        />
      </Field>

      <div className="space-y-2">
        <PasswordInput
          id="password"
          label="Password"
          value={password}
          onChange={(value) => {
            setPassword(value);
            setFieldErrors((current) => ({ ...current, password: '' }));
          }}
          onBlur={() => setTouched((state) => ({ ...state, password: true }))}
          error={passwordErrorValue}
          autoComplete="new-password"
          disabled={submitting}
        />
        <PasswordRules password={password} />
      </div>

      <PasswordInput
        id="confirmPassword"
        label="Confirm password"
        value={confirmPassword}
        onChange={(value) => {
          setConfirmPassword(value);
          setFieldErrors((current) => ({ ...current, confirmPassword: '' }));
        }}
        onBlur={() => setTouched((state) => ({ ...state, confirmPassword: true }))}
        error={confirmError}
        autoComplete="new-password"
        disabled={submitting}
      />

      <TermsField
        checked={terms}
        onChange={(value) => {
          setTerms(value);
          setFieldErrors((current) => ({ ...current, termsAccepted: '' }));
        }}
        error={serverMessage(fieldErrors.termsAccepted)}
        disabled={submitting}
      />

      {error ? <ErrorNote message={error} /> : null}

      <Button type="submit" className="w-full" size="lg" loading={submitting}>
        {submitting ? 'Creating account…' : 'Create teacher account'}
      </Button>

      <p className="flex items-center justify-center gap-1.5 text-[11.5px] text-subtle">
        <GraduationCap className="h-3.5 w-3.5" aria-hidden />
        The teacher role comes from the invitation, never from this form.
      </p>
    </form>,
  );
}
