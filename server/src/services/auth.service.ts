import type { Env, Role, SessionUser, UserRecord } from '../types';
import { DUMMY_HASH, hashPassword, verifyPassword } from '../auth/password';
import {
  INVITATION_TTL_SECONDS,
  VERIFICATION_TTL_SECONDS,
  createOpaqueToken,
  hashOpaqueToken,
  signSessionToken,
} from '../auth/tokens';
import { errors } from '../http/errors';
import * as usersRepo from '../db/users.repo';
import * as invitationsRepo from '../db/invitations.repo';
import * as verificationRepo from '../db/verification.repo';
import * as authEvents from '../db/auth-events.repo';
import { isEmailConfigured, sendEmail } from './email.service';

export interface LoginResult {
  user: SessionUser;
  token: string;
}

export interface RegistrationContext {
  ip: string;
  origin: string;
}

export interface RegistrationResult {
  user: SessionUser;
  /** Null when the account must verify its email before a session is created. */
  token: string | null;
  verificationRequired: boolean;
  verificationSent: boolean;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function publicProfile(user: UserRecord): SessionUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    subject: user.subject,
    gradeLevel: user.grade_level,
  };
}

async function createSession(env: Env, user: UserRecord): Promise<LoginResult> {
  const token = await signSessionToken({ sub: user.id, role: user.role }, env.JWT_SECRET);
  return { user: publicProfile(user), token };
}

export async function login(env: Env, email: string, password: string): Promise<LoginResult> {
  const user = await usersRepo.findByEmail(env.DB, email);

  if (!user) {
    // Equalise timing so an unknown email is not distinguishable from a wrong password.
    await verifyPassword(password, DUMMY_HASH);
    throw errors.invalidCredentials();
  }

  if (!user.is_active) {
    if (user.email_verified_at == null) throw errors.emailNotVerified();
    throw errors.disabled();
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) throw errors.invalidCredentials();

  const now = new Date().toISOString();
  await usersRepo.touchLastLogin(env.DB, user.id, now);
  return createSession(env, user);
}

export async function currentUser(env: Env, userId: string): Promise<SessionUser & { lastLoginAt: string | null }> {
  const user = await usersRepo.findById(env.DB, userId);
  if (!user) throw errors.unauthenticated();
  if (!user.is_active) throw errors.disabled();
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    subject: user.subject,
    gradeLevel: user.grade_level,
    lastLoginAt: user.last_login_at,
  };
}

/** Issues a hashed, expiring, single-use verification token and tries to mail it. */
async function issueVerificationToken(
  env: Env,
  user: { id: string; email: string; name: string },
  origin: string,
): Promise<boolean> {
  const token = createOpaqueToken();
  const tokenHash = await hashOpaqueToken(token);
  const now = Date.now();
  await verificationRepo.create(env.DB, {
    id: crypto.randomUUID(),
    userId: user.id,
    tokenHash,
    expiresAt: new Date(now + VERIFICATION_TTL_SECONDS * 1000).toISOString(),
    createdAt: new Date(now).toISOString(),
  });

  const link = `${origin}/verify-email?token=${encodeURIComponent(token)}`;
  return sendEmail(env, {
    to: user.email,
    subject: 'Verify your MinuteHire AI account',
    text: `Hi ${user.name},\n\nConfirm your email address to activate your MinuteHire AI student account:\n\n${link}\n\nThis link expires in 24 hours and can be used once. If you did not create this account, ignore this message.\n`,
    html:
      `<p>Hi ${user.name},</p><p>Confirm your email address to activate your MinuteHire AI student account.</p>` +
      `<p><a href="${link}">Verify my email</a></p>` +
      `<p>This link expires in 24 hours and can be used once. If you did not create this account, ignore this message.</p>`,
  });
}

/**
 * Public student self-registration.
 *
 * The role is hard-coded to STUDENT here — the request schema is strict, so a
 * client-supplied `role` is rejected as an unknown field before this runs.
 */
export async function registerStudent(
  env: Env,
  input: { fullName: string; email: string; password: string },
  context: RegistrationContext,
): Promise<RegistrationResult> {
  const email = normalizeEmail(input.email);
  const existing = await usersRepo.findByEmail(env.DB, email);
  if (existing) {
    await authEvents.record(env.DB, {
      event: 'REGISTRATION_REJECTED',
      outcome: 'FAILED',
      email,
      reason: 'DUPLICATE_EMAIL',
      ip: context.ip,
    });
    throw errors.emailInUse();
  }

  const verificationRequired = isEmailConfigured(env);
  const passwordHash = await hashPassword(input.password);
  const id = crypto.randomUUID();

  try {
    await usersRepo.create(env.DB, {
      id,
      name: input.fullName,
      email,
      passwordHash,
      role: 'STUDENT',
      isActive: verificationRequired ? 0 : 1,
      emailVerifiedAt: verificationRequired ? null : new Date().toISOString(),
    });
  } catch (error) {
    if (usersRepo.isUniqueViolation(error)) {
      await authEvents.record(env.DB, {
        event: 'REGISTRATION_REJECTED',
        outcome: 'FAILED',
        email,
        reason: 'DUPLICATE_EMAIL_RACE',
        ip: context.ip,
      });
      throw errors.emailInUse();
    }
    throw error;
  }

  const created = await usersRepo.findById(env.DB, id);
  if (!created) throw errors.internal('Your account could not be created. Please try again.');

  await authEvents.record(env.DB, {
    event: 'STUDENT_REGISTERED',
    outcome: 'SUCCESS',
    email,
    userId: id,
    role: 'STUDENT',
    ip: context.ip,
  });

  let verificationSent = false;
  if (verificationRequired) {
    verificationSent = await issueVerificationToken(env, created, context.origin);
    return {
      user: publicProfile(created),
      token: null,
      verificationRequired: true,
      verificationSent,
    };
  }

  const session = await createSession(env, created);
  return { user: session.user, token: session.token, verificationRequired: false, verificationSent };
}

export interface InvitationView {
  email: string;
  role: Role;
  subject: string | null;
  expiresAt: string;
}

export async function validateInvitation(env: Env, token: string): Promise<InvitationView | null> {
  const tokenHash = await hashOpaqueToken(token);
  const row = await invitationsRepo.findByTokenHash(env.DB, tokenHash);
  if (!row) return null;
  if (row.used_at) return null;
  if (row.expires_at <= new Date().toISOString()) return null;
  return { email: row.email, role: row.role, subject: row.subject ?? null, expiresAt: row.expires_at };
}

/**
 * Teacher (and only teacher) registration through an administrator-issued
 * invitation. The role comes from the invitation row, never from the request.
 */
export async function registerFromInvitation(
  env: Env,
  input: { token: string; fullName: string; subject?: string; password: string },
  context: RegistrationContext,
): Promise<RegistrationResult> {
  const tokenHash = await hashOpaqueToken(input.token);
  const invitation = await invitationsRepo.findByTokenHash(env.DB, tokenHash);
  const now = new Date().toISOString();
  if (!invitation || invitation.used_at || invitation.expires_at <= now) {
    await authEvents.record(env.DB, {
      event: 'REGISTRATION_REJECTED',
      outcome: 'FAILED',
      reason: 'INVITATION_INVALID',
      ip: context.ip,
    });
    throw errors.invitationInvalid();
  }

  const existing = await usersRepo.findByEmail(env.DB, invitation.email);
  if (existing) {
    await authEvents.record(env.DB, {
      event: 'REGISTRATION_REJECTED',
      outcome: 'FAILED',
      email: invitation.email,
      reason: 'DUPLICATE_EMAIL',
      ip: context.ip,
    });
    throw errors.emailInUse();
  }

  // Atomic claim: two concurrent submissions cannot both consume the token.
  const claimed = await invitationsRepo.claim(env.DB, invitation.id, now);
  if (!claimed) throw errors.invitationInvalid();

  const id = crypto.randomUUID();
  try {
    await usersRepo.create(env.DB, {
      id,
      name: input.fullName,
      email: invitation.email,
      passwordHash: await hashPassword(input.password),
      role: invitation.role,
      subject: input.subject?.trim() || invitation.subject || null,
      isActive: 1,
      emailVerifiedAt: now,
    });
  } catch (error) {
    await invitationsRepo.release(env.DB, invitation.id, now);
    if (usersRepo.isUniqueViolation(error)) throw errors.emailInUse();
    throw error;
  }

  const created = await usersRepo.findById(env.DB, id);
  if (!created) throw errors.internal('Your account could not be created. Please try again.');

  await authEvents.record(env.DB, {
    event: 'INVITATION_REGISTERED',
    outcome: 'SUCCESS',
    email: created.email,
    userId: id,
    role: created.role,
    ip: context.ip,
  });

  const session = await createSession(env, created);
  return { user: session.user, token: session.token, verificationRequired: false, verificationSent: false };
}

export async function verifyEmail(env: Env, token: string, ip: string): Promise<{ verified: true }> {
  const tokenHash = await hashOpaqueToken(token);
  const row = await verificationRepo.findActiveByTokenHash(env.DB, tokenHash);
  if (!row || row.expires_at <= new Date().toISOString()) throw errors.tokenInvalid();

  const now = new Date().toISOString();
  const consumed = await verificationRepo.consume(env.DB, row.id, now);
  if (!consumed) throw errors.tokenInvalid();

  await usersRepo.markEmailVerified(env.DB, row.user_id);
  await authEvents.record(env.DB, {
    event: 'EMAIL_VERIFIED',
    outcome: 'SUCCESS',
    userId: row.user_id,
    ip,
  });
  return { verified: true };
}

/**
 * Re-issues a verification token. The response is intentionally identical for
 * unknown, already-verified and freshly-issued addresses so the endpoint cannot
 * be used to discover accounts. Throttled per account.
 */
export async function resendVerification(env: Env, rawEmail: string, ip: string): Promise<{ sent: true }> {
  if (!isEmailConfigured(env)) throw errors.emailNotConfigured();

  const email = normalizeEmail(rawEmail);
  const user = await usersRepo.findByEmail(env.DB, email);
  if (!user || user.email_verified_at) return { sent: true };

  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const recentCount = await verificationRepo.countSince(env.DB, user.id, since);
  if (recentCount >= 5) return { sent: true };

  const latest = await verificationRepo.latestForUser(env.DB, user.id);
  if (latest && Date.now() - Date.parse(latest.created_at) < 60_000) return { sent: true };

  const origin = env.APP_ORIGIN ?? 'http://127.0.0.1:8787';
  await issueVerificationToken(env, user, origin.split(',')[0]!.trim());
  await authEvents.record(env.DB, {
    event: 'REGISTRATION_REJECTED',
    outcome: 'SUCCESS',
    email,
    userId: user.id,
    reason: 'VERIFICATION_RESENT',
    ip,
  });
  return { sent: true };
}

export interface NewInvitation {
  id: string;
  token: string;
  email: string;
  role: Role;
  subject: string | null;
  expiresAt: string;
  inviteUrl: string;
}

/** Admin-only: issue a single-use teacher invitation. */
export async function createInvitation(
  env: Env,
  input: { email: string; role: Role; subject?: string },
  admin: { id: string; email: string },
  origin: string,
  ip: string,
): Promise<NewInvitation> {
  if (input.role !== 'TEACHER') throw errors.invalidInvitationRole();

  const email = normalizeEmail(input.email);
  const existing = await usersRepo.findByEmail(env.DB, email);
  if (existing) {
    await authEvents.record(env.DB, {
      event: 'INVITATION_CREATED',
      outcome: 'FAILED',
      email,
      role: 'TEACHER',
      reason: 'DUPLICATE_EMAIL',
      ip,
    });
    throw errors.emailInUse();
  }

  const token = createOpaqueToken();
  const tokenHash = await hashOpaqueToken(token);
  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + INVITATION_TTL_SECONDS * 1000).toISOString();
  const id = crypto.randomUUID();

  const subject = input.subject?.trim() || null;

  await invitationsRepo.create(env.DB, {
    id,
    tokenHash,
    email,
    role: 'TEACHER',
    subject,
    invitedBy: admin.id,
    expiresAt,
    createdAt,
  });

  await authEvents.record(env.DB, {
    event: 'INVITATION_CREATED',
    outcome: 'SUCCESS',
    email,
    userId: admin.id,
    role: 'TEACHER',
    reason: 'ADMIN_ISSUED',
    ip,
  });

  const inviteUrl = `${origin}/signup/invitation?token=${encodeURIComponent(token)}`;
  void sendEmail(env, {
    to: email,
    subject: 'You are invited to MinuteHire AI',
    text: `You have been invited to teach on MinuteHire AI.\n\nAccept the invitation (valid for 7 days):\n${inviteUrl}\n\nThe link can be used once. If you were not expecting this, ignore it.\n`,
  }).catch(() => undefined);

  return { id, token, email, role: 'TEACHER', subject, expiresAt, inviteUrl };
}

export async function revokeInvitation(env: Env, id: string, adminId: string, ip: string): Promise<void> {
  const revoked = await invitationsRepo.revoke(env.DB, id, new Date().toISOString());
  if (!revoked) throw errors.notFound('That invitation is already used, expired or gone.');
  await authEvents.record(env.DB, {
    event: 'INVITATION_REVOKED',
    outcome: 'SUCCESS',
    userId: adminId,
    reason: id,
    ip,
  });
}

/** Admin-only provisioning across Student, Teacher, and Admin accounts. */
export async function provisionUser(
  env: Env,
  input: { name: string; email: string; password: string; role: Role; subject?: string; gradeLevel?: string },
  admin: { id: string; email: string },
  ip: string,
): Promise<SessionUser> {
  const email = normalizeEmail(input.email);
  const existing = await usersRepo.findByEmail(env.DB, email);
  if (existing) {
    await authEvents.record(env.DB, {
      event: 'USER_PROVISIONED',
      outcome: 'FAILED',
      email,
      userId: admin.id,
      role: input.role,
      reason: 'DUPLICATE_EMAIL',
      ip,
    });
    throw errors.emailInUse();
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const subject = input.role === 'TEACHER' ? input.subject?.trim() || null : null;
  const gradeLevel = input.role === 'STUDENT' ? input.gradeLevel?.trim() || null : null;
  try {
    await usersRepo.create(env.DB, {
      id,
      name: input.name,
      email,
      passwordHash: await hashPassword(input.password),
      role: input.role,
      subject,
      gradeLevel,
      isActive: 1,
      emailVerifiedAt: now,
    });
  } catch (error) {
    if (usersRepo.isUniqueViolation(error)) throw errors.emailInUse();
    throw error;
  }

  await authEvents.record(env.DB, {
    event: 'USER_PROVISIONED',
    outcome: 'SUCCESS',
    email,
    userId: admin.id,
    role: input.role,
    reason: 'ADMIN_AUTHORISED',
    ip,
  });

  const created = await usersRepo.findById(env.DB, id);
  if (!created) throw errors.internal('The account could not be provisioned.');
  return publicProfile(created);
}

export async function updateProfile(
  env: Env,
  user: SessionUser,
  input: { name: string; subject?: string | null; gradeLevel?: string | null },
  ip: string,
): Promise<SessionUser> {
  const existing = await usersRepo.findById(env.DB, user.id);
  if (!existing) throw errors.unauthenticated();

  const subject =
    user.role === 'TEACHER'
      ? (input.subject === undefined ? existing.subject : input.subject?.trim() || null)
      : existing.subject;
  const gradeLevel =
    user.role === 'STUDENT'
      ? (input.gradeLevel === undefined ? existing.grade_level : input.gradeLevel?.trim() || null)
      : existing.grade_level;

  await usersRepo.updateProfile(env.DB, user.id, {
    name: input.name.trim(),
    subject,
    gradeLevel,
  });

  await authEvents.record(env.DB, {
    event: 'PROFILE_UPDATED',
    outcome: 'SUCCESS',
    email: existing.email,
    userId: existing.id,
    role: existing.role,
    ip,
  });

  const updated = await usersRepo.findById(env.DB, user.id);
  if (!updated) throw errors.internal('Profile update failed.');
  return publicProfile(updated);
}

export async function changePassword(
  env: Env,
  user: SessionUser,
  input: { currentPassword: string; newPassword: string },
  ip: string,
): Promise<void> {
  const existing = await usersRepo.findById(env.DB, user.id);
  if (!existing) throw errors.unauthenticated();

  const valid = await verifyPassword(input.currentPassword, existing.password_hash);
  if (!valid) {
    await authEvents.record(env.DB, {
      event: 'PASSWORD_CHANGED',
      outcome: 'FAILED',
      email: existing.email,
      userId: existing.id,
      role: existing.role,
      reason: 'INVALID_CURRENT_PASSWORD',
      ip,
    });
    throw errors.invalidCredentials();
  }

  await usersRepo.updatePassword(env.DB, user.id, await hashPassword(input.newPassword));
  await authEvents.record(env.DB, {
    event: 'PASSWORD_CHANGED',
    outcome: 'SUCCESS',
    email: existing.email,
    userId: existing.id,
    role: existing.role,
    ip,
  });
}

export async function adminResetPassword(
  env: Env,
  targetUserId: string,
  newPassword: string,
  admin: { id: string; email: string },
  ip: string,
): Promise<void> {
  const target = await usersRepo.findById(env.DB, targetUserId);
  if (!target) throw errors.notFound('We could not find that account.');

  await usersRepo.updatePassword(env.DB, target.id, await hashPassword(newPassword));
  await authEvents.record(env.DB, {
    event: 'PASSWORD_RESET_BY_ADMIN',
    outcome: 'SUCCESS',
    email: target.email,
    userId: admin.id,
    role: target.role,
    reason: `TARGET_${target.id}`,
    ip,
  });
}

export async function listInvitations(env: Env) {
  const rows = await invitationsRepo.list(env.DB);
  const now = new Date().toISOString();
  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    role: row.role,
    subject: row.subject ?? null,
    status: row.used_at ? 'USED' : row.expires_at <= now ? 'EXPIRED' : 'PENDING',
    expiresAt: row.expires_at,
    usedAt: row.used_at,
    createdAt: row.created_at,
  }));
}
