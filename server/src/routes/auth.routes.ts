import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Context } from 'hono';
import type { AppBindings } from '../types';
import {
  changePasswordSchema,
  invitationRegisterSchema,
  invitationTokenSchema,
  loginSchema,
  parse,
  registerSchema,
  resendVerificationSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from '../validation/schemas';
import {
  changePassword,
  login,
  registerFromInvitation,
  registerStudent,
  resendVerification,
  updateProfile,
  validateInvitation,
  verifyEmail,
} from '../services/auth.service';
import { FixedWindowLimiter, requireAuth } from '../auth/guards';
import { LIMITS } from '../config';
import { errors } from '../http/errors';
import { ok } from '../http/respond';
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from '../auth/tokens';

const loginLimiter = new FixedWindowLimiter(LIMITS.loginAttempts, LIMITS.loginWindowMs);
/** Registration is cheap to attempt and expensive to hash, so cap it well above
 *  normal human use but low enough to blunt scripted account creation. */
const signupLimiter = new FixedWindowLimiter(40, 15 * 60 * 1000);
const verificationLimiter = new FixedWindowLimiter(30, 15 * 60 * 1000);

function isSecureRequest(c: Context<AppBindings>): boolean {
  const forwardedProto = c.req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (forwardedProto === 'https') return true;
  const parsed = new URL(c.req.url);
  return parsed.protocol === 'https:';
}

function clientIp(c: Context<AppBindings>): string {
  return c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for') ?? 'local';
}

/** The origin the browser used. `Origin` is sent on same-origin POSTs; the
 *  URL fallback covers non-browser clients and keeps the port intact. */
function requestOrigin(c: Context<AppBindings>): string {
  const origin = c.req.header('origin');
  if (origin) {
    try {
      return new URL(origin).origin;
    } catch {
      // fall through
    }
  }
  return new URL(c.req.url).origin;
}

function setSessionCookie(c: Context<AppBindings>, token: string): void {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: isSecureRequest(c),
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export const authRoutes = new Hono<AppBindings>();

authRoutes.post('/login', async (c) => {
  const payload = parse(loginSchema, await c.req.json().catch(() => ({})));
  const ip = clientIp(c);
  const key = `${payload.email.toLowerCase()}|${ip}`;

  const gate = loginLimiter.check(key);
  if (!gate.allowed) throw errors.rateLimited(gate.retryAfterSeconds);

  const result = await login(c.env, payload.email, payload.password);
  loginLimiter.reset(key);
  setSessionCookie(c, result.token);

  return ok(c, { user: result.user, expiresIn: SESSION_TTL_SECONDS });
});

/**
 * Public student registration. The body schema is strict and contains no role
 * field, so `role: "ADMIN"` or `role: "TEACHER"` is a 400 validation error and
 * the service always assigns STUDENT.
 */
authRoutes.post('/register', async (c) => {
  const ip = clientIp(c);
  const gate = signupLimiter.check(`register|${ip}`);
  if (!gate.allowed) throw errors.rateLimited(gate.retryAfterSeconds);

  const payload = parse(registerSchema, await c.req.json().catch(() => ({})));
  const result = await registerStudent(c.env, payload, { ip, origin: requestOrigin(c) });

  if (result.token) setSessionCookie(c, result.token);

  return c.json(
    {
      data: {
        user: result.user,
        verificationRequired: result.verificationRequired,
        verificationSent: result.verificationSent,
        expiresIn: result.token ? SESSION_TTL_SECONDS : 0,
      },
    },
    201,
  );
});

/** Public: a teacher accepts an administrator-issued invitation. */
authRoutes.post('/register/invitation', async (c) => {
  const ip = clientIp(c);
  const gate = signupLimiter.check(`invitation|${ip}`);
  if (!gate.allowed) throw errors.rateLimited(gate.retryAfterSeconds);

  const payload = parse(invitationRegisterSchema, await c.req.json().catch(() => ({})));
  const result = await registerFromInvitation(c.env, payload, { ip, origin: requestOrigin(c) });

  if (result.token) setSessionCookie(c, result.token);

  return c.json(
    {
      data: {
        user: result.user,
        verificationRequired: false,
        verificationSent: false,
        expiresIn: result.token ? SESSION_TTL_SECONDS : 0,
      },
    },
    201,
  );
});

/** Public: lets the sign-up page show which address/role an invite belongs to. */
authRoutes.get('/invitations/:token', async (c) => {
  const gate = verificationLimiter.check(`invite-lookup|${clientIp(c)}`);
  if (!gate.allowed) throw errors.rateLimited(gate.retryAfterSeconds);

  const { token } = parse(invitationTokenSchema, { token: c.req.param('token') });
  const invitation = await validateInvitation(c.env, token);
  if (!invitation) throw errors.invitationInvalid();
  return ok(c, invitation);
});

authRoutes.post('/verification/verify', async (c) => {
  const gate = verificationLimiter.check(`verify|${clientIp(c)}`);
  if (!gate.allowed) throw errors.rateLimited(gate.retryAfterSeconds);

  const { token } = parse(verifyEmailSchema, await c.req.json().catch(() => ({})));
  const result = await verifyEmail(c.env, token, clientIp(c));
  return ok(c, result);
});

authRoutes.post('/verification/resend', async (c) => {
  const payload = parse(resendVerificationSchema, await c.req.json().catch(() => ({})));
  const result = await resendVerification(c.env, payload.email, clientIp(c));
  return ok(c, result);
});

authRoutes.post('/logout', (c) => {
  const existing = getCookie(c, SESSION_COOKIE);
  if (existing) {
    deleteCookie(c, SESSION_COOKIE, {
      path: '/',
      secure: isSecureRequest(c),
      sameSite: 'Lax',
    });
  }
  return ok(c, { ok: true });
});

authRoutes.get('/me', requireAuth, (c) => {
  const user = c.get('user');
  return ok(c, { user });
});

authRoutes.patch('/me', requireAuth, async (c) => {
  const user = c.get('user');
  const payload = parse(updateProfileSchema, await c.req.json().catch(() => ({})));
  const updated = await updateProfile(c.env, user, payload, clientIp(c));
  return ok(c, { user: updated });
});

authRoutes.post('/change-password', requireAuth, async (c) => {
  const user = c.get('user');
  const payload = parse(changePasswordSchema, await c.req.json().catch(() => ({})));
  await changePassword(c.env, user, payload, clientIp(c));
  return ok(c, { updated: true });
});
