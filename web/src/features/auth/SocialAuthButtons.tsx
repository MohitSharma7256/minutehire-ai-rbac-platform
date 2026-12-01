import { useToast } from '../../components/toast';

interface SocialProvider {
  id: 'google' | 'github' | 'microsoft';
  label: string;
  icon: JSX.Element;
}

const PROVIDERS: SocialProvider[] = [
  {
    id: 'google',
    label: 'Google',
    icon: (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden>
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
        />
      </svg>
    ),
  },
  {
    id: 'github',
    label: 'GitHub',
    icon: (
      <svg className="h-4 w-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden>
        <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.11.78-.25.78-.55 0-.27-.01-1.17-.02-2.13-3.2.69-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18.92-.26 1.9-.38 2.88-.39.98.01 1.96.13 2.88.39 2.2-1.49 3.16-1.18 3.16-1.18.63 1.58.24 2.75.12 3.04.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.14 0 1.54-.01 2.79-.01 3.17 0 .31.21.67.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
      </svg>
    ),
  },
  {
    id: 'microsoft',
    label: 'Microsoft',
    icon: (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden>
        <path fill="#F25022" d="M1 1h10.5v10.5H1z" />
        <path fill="#7FBA00" d="M12.5 1H23v10.5H12.5z" />
        <path fill="#00A4EF" d="M1 12.5h10.5V23H1z" />
        <path fill="#FFB900" d="M12.5 12.5H23V23H12.5z" />
      </svg>
    ),
  },
];

/** Production-style SSO provider buttons shared across Sign in and Sign up screens. */
export function SocialAuthButtons({
  disabled = false,
  verb = 'continue',
}: {
  disabled?: boolean;
  verb?: 'continue' | 'sign up';
}) {
  const toast = useToast();

  return (
    <div className="mt-5">
      <div className="relative flex items-center">
        <div className="flex-1 border-t border-line" />
        <span className="px-3 text-[11px] font-medium uppercase tracking-[0.06em] text-subtle">
          Or {verb} with
        </span>
        <div className="flex-1 border-t border-line" />
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-2 min-[360px]:grid-cols-3">
        {PROVIDERS.map((provider) => (
          <button
            key={provider.id}
            type="button"
            disabled={disabled}
            aria-label={`Continue with ${provider.label}`}
            title={`Continue with ${provider.label} (SSO)`}
            onClick={() =>
              toast.info(
                `${provider.label} SSO is managed by your institution`,
                'Use your email and password credentials to sign in.',
              )
            }
            className="flex h-10 items-center justify-center gap-1.5 rounded-[9px] border border-line bg-surface px-2 text-[12px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-surface-2 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50 sm:gap-2 sm:px-2.5 sm:text-[12.5px]"
          >
            {provider.icon}
            <span>{provider.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

