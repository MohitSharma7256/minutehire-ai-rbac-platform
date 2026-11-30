import type { Context, MiddlewareHandler, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import { verifySessionToken, SESSION_COOKIE } from './tokens';
import { errors } from '../http/errors';
import type { AppBindings, Role, SessionUser, UserRecord } from '../types';

/** Loads the signed-in user from the session cookie and re-reads the DB row,
 *  so a role change or deactivation takes effect immediately. */
export const requireAuth: MiddlewareHandler<AppBindings> = async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) throw errors.unauthenticated('Please sign in to continue.');

  const claims = await verifySessionToken(token, c.env.JWT_SECRET);
  if (!claims) throw errors.unauthenticated();

  const row = await c.env.DB.prepare(
    'SELECT id, name, email, role, is_active, subject, grade_level FROM users WHERE id = ?',
  )
    .bind(claims.sub)
    .first<
      Pick<UserRecord, 'id' | 'name' | 'email' | 'role' | 'is_active' | 'subject' | 'grade_level'>
    >();

  if (!row) throw errors.unauthenticated();
  if (!row.is_active) throw errors.disabled();

  const user: SessionUser = {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    subject: row.subject,
    gradeLevel: row.grade_level,
  };
  c.set('user', user);
  await next();
};

export function requireRole(...roles: Role[]): MiddlewareHandler<AppBindings> {
  return async (c: Context<AppBindings>, next: Next) => {
    const user = c.get('user');
    if (!roles.includes(user.role)) {
      throw errors.forbidden(
        `This area is for ${roles.map((r) => r.toLowerCase()).join(' or ')} accounts.`,
      );
    }
    await next();
  };
}

/** Blocks cross-site state-changing requests. Same-origin (and non-browser
 *  clients that omit Origin) are allowed. */
export const sameOriginGuard: MiddlewareHandler<AppBindings> = async (c, next) => {
  const method = c.req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return next();

  const origin = c.req.header('origin');
  if (origin) {
    let originHost = '';
    try {
      originHost = new URL(origin).host;
    } catch {
      throw errors.invalidOrigin();
    }
    const requestHost = new URL(c.req.url).host;
    const allowList = (c.env.APP_ORIGIN ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
      .map((value) => {
        try {
          return new URL(value).host;
        } catch {
          return value;
        }
      });
    if (originHost !== requestHost && !allowList.includes(originHost)) {
      throw errors.invalidOrigin();
    }
  }
  await next();
};

/** Fixed-window in-memory limiter. Documented limitation: it is per isolate,
 *  which is sufficient for this assessment's single-region demo. */
export class FixedWindowLimiter {
  private buckets = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  check(key: string): { allowed: boolean; retryAfterSeconds: number } {
    const now = Date.now();
    const bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
      return { allowed: true, retryAfterSeconds: 0 };
    }
    bucket.count += 1;
    if (bucket.count > this.limit) {
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
    }
    return { allowed: true, retryAfterSeconds: 0 };
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }
}
