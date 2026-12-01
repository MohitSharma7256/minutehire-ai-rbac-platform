import { Hono } from 'hono';
import type { Context } from 'hono';
import type { AppBindings } from '../types';
import { requireAuth, requireRole } from '../auth/guards';
import {
  adminResetPasswordSchema,
  analyticsQuerySchema,
  createInvitationSchema,
  logIdSchema,
  logQuerySchema,
  parse,
  provisionUserSchema,
  queryObject,
} from '../validation/schemas';
import * as logsRepo from '../db/logs.repo';
import * as usersRepo from '../db/users.repo';
import { overview } from '../services/analytics.service';
import { toLogDto } from '../services/message.service';
import {
  adminResetPassword,
  createInvitation,
  listInvitations,
  provisionUser,
  revokeInvitation,
} from '../services/auth.service';
import { errors } from '../http/errors';
import { ok, paginate } from '../http/respond';

function clientIp(c: Context<AppBindings>): string {
  return c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for') ?? 'local';
}

/** Origin the browser used, so invite links keep the exact host and port. */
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

/**
 * Wrangler's local proxy reports a bare loopback origin (`http://127.0.0.1`),
 * which would produce invite links pointing at port 80. Only in that case does
 * APP_ORIGIN (the configured public origin) supply the missing port; every
 * real deployment keeps the origin the browser actually used.
 */
function publicOrigin(c: Context<AppBindings>): string {
  const origin = requestOrigin(c);
  if (/^https?:\/\/(127\.0\.0\.1|localhost)$/.test(origin)) {
    const configured = (c.env.APP_ORIGIN ?? '').split(',')[0]?.trim();
    if (configured) {
      try {
        return new URL(configured).origin;
      } catch {
        // fall through to the request origin
      }
    }
  }
  return origin;
}

export const adminRoutes = new Hono<AppBindings>();

// Every route in this router is admin-only. Unauthenticated callers get 401 and
// teacher/student callers get 403 before any handler runs.
adminRoutes.use('*', requireAuth, requireRole('ADMIN'));

adminRoutes.get('/stats', async (c) => {
  const query = parse(analyticsQuerySchema, queryObject(c.req.url));
  const data = await overview(c.env, query.days);
  return ok(c, data);
});

adminRoutes.get('/logs', async (c) => {
  const query = parse(logQuerySchema, queryObject(c.req.url));
  const { rows, total } = await logsRepo.list(c.env.DB, query);
  return ok(c, rows.map(toLogDto), { pagination: paginate(query.page, query.pageSize, total) });
});

adminRoutes.get('/logs/:id', async (c) => {
  const { id } = parse(logIdSchema, { id: c.req.param('id') });
  const row = await logsRepo.findById(c.env.DB, id);
  if (!row) throw errors.notFound('That interaction no longer exists.');
  return ok(c, toLogDto(row));
});

/** Accounts list for the admin "People" screen. */
adminRoutes.get('/users', async (c) => {
  const rows = await usersRepo.listRecent(c.env.DB);
  const now = new Date().toISOString();
  return ok(
    c,
    rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      subject: row.subject ?? null,
      gradeLevel: row.grade_level ?? null,
      status: !row.is_active ? 'PENDING_VERIFICATION' : 'ACTIVE',
      emailVerified: Boolean(row.email_verified_at),
      createdAt: row.created_at,
      lastLoginAt: row.last_login_at,
    })),
    { serverTime: now },
  );
});

/** Admin-authorized provisioning across Student, Teacher and Admin accounts. */
adminRoutes.post('/users', async (c) => {
  const payload = parse(provisionUserSchema, await c.req.json().catch(() => ({})));
  const admin = c.get('user');
  const user = await provisionUser(c.env, payload, { id: admin.id, email: admin.email }, clientIp(c));
  return c.json({ data: { user } }, 201);
});

/** Admin-authorized password reset for any user account. */
adminRoutes.post('/users/:id/reset-password', async (c) => {
  const { id } = parse(logIdSchema, { id: c.req.param('id') });
  const payload = parse(adminResetPasswordSchema, await c.req.json().catch(() => ({})));
  const admin = c.get('user');
  await adminResetPassword(c.env, id, payload.newPassword, { id: admin.id, email: admin.email }, clientIp(c));
  return ok(c, { reset: true });
});

adminRoutes.get('/invitations', async (c) => {
  return ok(c, await listInvitations(c.env));
});

adminRoutes.post('/invitations', async (c) => {
  const payload = parse(createInvitationSchema, await c.req.json().catch(() => ({})));
  const admin = c.get('user');
  const invitation = await createInvitation(
    c.env,
    payload,
    { id: admin.id, email: admin.email },
    publicOrigin(c),
    clientIp(c),
  );
  return c.json({ data: invitation }, 201);
});

adminRoutes.post('/invitations/:id/revoke', async (c) => {
  const { id } = parse(logIdSchema, { id: c.req.param('id') });
  const admin = c.get('user');
  await revokeInvitation(c.env, id, admin.id, clientIp(c));
  return ok(c, { revoked: true });
});
