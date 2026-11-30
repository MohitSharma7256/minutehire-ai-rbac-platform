import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, MailCheck, XCircle } from 'lucide-react';
import { BrandWordmark } from '../components/layout/Brand';
import { api, ApiError } from '../lib/api';

type State = 'idle' | 'checking' | 'verified' | 'failed';

/**
 * Landing page for the verification link. The token is single-use, so the
 * request is guarded with a ref: a StrictMode double-mount must not try to
 * consume the same token twice.
 */
export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [state, setState] = useState<State>('idle');
  const [message, setMessage] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (!token || token.length < 16) {
      setState('failed');
      setMessage('This verification link is incomplete. Open the exact link from your email.');
      return;
    }

    setState('checking');
    api<{ verified: boolean }>('/auth/verification/verify', { method: 'POST', body: { token } })
      .then(() => setState('verified'))
      .catch((error: unknown) => {
        setMessage(
          error instanceof ApiError
            ? error.message
            : 'We could not reach the server. Try the link again in a moment.',
        );
        setState('failed');
      });
  }, [token]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-[440px]">
        <div className="mb-6 flex justify-center">
          <Link to="/" aria-label="MinuteHire AI home">
            <BrandWordmark />
          </Link>
        </div>

        <div className="rounded-[16px] border border-line bg-surface p-6 shadow-xs sm:p-7">
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">Email verification</h1>

          <div className="mt-4 space-y-4" role="status" aria-live="polite">
            {state === 'checking' || state === 'idle' ? (
              <div className="flex items-start gap-3 rounded-[10px] border border-line bg-surface-2 px-3.5 py-3">
                <Loader2 className="mt-0.5 h-4 w-4 animate-spin text-muted" aria-hidden />
                <p className="text-[13px] text-muted">Confirming your email address…</p>
              </div>
            ) : null}

            {state === 'verified' ? (
              <div className="flex items-start gap-3 rounded-[10px] border border-ok/25 bg-ok-soft px-3.5 py-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden />
                <div>
                  <p className="text-[13px] font-medium text-ok">Your email address is verified.</p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-ok/80">
                    You can now sign in with the password you chose.
                  </p>
                </div>
              </div>
            ) : null}

            {state === 'failed' ? (
              <div className="flex items-start gap-3 rounded-[10px] border border-danger/20 bg-danger-soft px-3.5 py-3">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
                <div>
                  <p className="text-[13px] font-medium text-danger">That link did not work.</p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-danger/80">{message}</p>
                </div>
              </div>
            ) : null}

            <p className="flex items-start gap-2 text-[11.5px] leading-relaxed text-subtle">
              <MailCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              Verification links expire after 24 hours and can be used once.
            </p>

            <Link
              to="/login"
              className="inline-flex h-10 w-full items-center justify-center rounded-[9px] bg-brand text-[14px] font-medium text-white transition-colors hover:bg-brand-strong"
            >
              Go to sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
