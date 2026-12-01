import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { BrandWordmark } from '../components/layout/Brand';
import { useSession } from '../providers/session';
import { HOME_BY_ROLE } from '../providers/session';

declare global {
  interface Window {
    SwaggerUIBundle?: (config: Record<string, unknown>) => unknown;
  }
}

function loadAsset(kind: 'css' | 'js', href: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (kind === 'css') {
      const existing = document.querySelector(`link[data-swagger="${href}"]`);
      if (existing) return resolve();
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.dataset.swagger = href;
      link.onload = () => resolve();
      link.onerror = () => reject(new Error('stylesheet'));
      document.head.appendChild(link);
      return;
    }
    const existing = document.querySelector(`script[data-swagger="${href}"]`);
    if (existing) return resolve();
    const script = document.createElement('script');
    script.src = href;
    script.async = true;
    script.dataset.swagger = href;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('script'));
    document.body.appendChild(script);
  });
}

export function SwaggerPage() {
  const { user } = useSession();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        await loadAsset('css', '/swagger-ui/swagger-ui.css');
        await loadAsset('js', '/swagger-ui/swagger-ui-bundle.js');
        if (cancelled) return;
        if (!window.SwaggerUIBundle) throw new Error('missing bundle');
        window.SwaggerUIBundle({
          url: '/api/v1/openapi.json',
          dom_id: '#swagger-root',
          deepLinking: true,
          persistAuthorization: true,
          withCredentials: true,
          tryItOutEnabled: true,
          docExpansion: 'list',
          defaultModelsExpandDepth: 1,
          displayRequestDuration: true,
          filter: true,
          requestInterceptor: (req: { credentials?: string }) => {
            req.credentials = 'include';
            return req;
          },
        });
        if (!cancelled) setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const home = user ? HOME_BY_ROLE[user.role] : '/';

  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-[1200px] items-center gap-3 px-4 sm:px-6">
          <Link to="/" aria-label="MinuteHire AI home">
            <BrandWordmark />
          </Link>
          <span className="hidden h-5 w-px bg-line sm:block" aria-hidden />
          <span className="text-[12.5px] font-medium text-ink">API documentation</span>
          <span className="hidden rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[10.5px] text-muted sm:inline">
            OpenAPI 3.1
          </span>
          <div className="ml-auto flex items-center gap-2">
            <a
              href="/api/v1/openapi.json"
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-[12.5px] font-medium text-muted transition-colors hover:bg-black/[0.04] hover:text-ink sm:flex"
            >
              Raw JSON
              <ExternalLink className="h-3 w-3" />
            </a>
            <Link
              to={home}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface px-2.5 py-1.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-surface-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {user ? 'Back to workspace' : 'Back to app'}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] px-3 py-5 sm:px-6">
        <div className="rounded-[12px] border border-line bg-surface px-4 py-3">
          <p className="text-[12.5px] leading-relaxed text-muted">
            All endpoints require the <span className="font-mono text-[11.5px]">mh_session</span> cookie. Sign in through
            the app first (or call <span className="font-mono text-[11.5px]">POST /api/v1/auth/login</span> below), then use{' '}
            <span className="font-medium text-ink">Try it out</span> — requests run from this origin, so the session
            cookie is sent automatically.
          </p>
          {user ? (
            <p className="mt-1 text-[11.5px] text-subtle">
              You are signed in as {user.email} ({user.role.toLowerCase()}). Admin endpoints will return 403 for other roles.
            </p>
          ) : (
            <p className="mt-1 text-[11.5px] text-subtle">
              Not signed in — authenticated endpoints will return 401 until you log in.
            </p>
          )}
        </div>

        {status === 'error' ? (
          <div className="mt-4 rounded-[12px] border border-danger/20 bg-danger-soft px-4 py-3">
            <p className="text-[13px] font-medium text-danger">The documentation interface could not load.</p>
            <p className="mt-1 text-[12px] text-danger/80">
              The machine-readable spec is still available at{' '}
              <a href="/api/v1/openapi.json" className="underline">
                /api/v1/openapi.json
              </a>
              .
            </p>
          </div>
        ) : null}

        <div className="mt-4 overflow-hidden rounded-[12px] border border-line bg-surface">
          {status === 'loading' ? (
            <div className="flex items-center justify-center gap-2 px-4 py-16 text-[13px] text-muted">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-brand" aria-hidden />
              Loading Swagger UI…
            </div>
          ) : null}
          <div id="swagger-root" className="min-h-[420px]" />
        </div>

        <p className="mt-3 px-1 text-[11px] text-subtle">
          Note: Swagger UI loads from files bundled with this deployment — no third-party CDN is required at runtime.
        </p>
      </main>
    </div>
  );
}
