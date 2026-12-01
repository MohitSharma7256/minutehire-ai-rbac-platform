import type { D1Database, Role } from '../types';

export type AuthEventName =
  | 'STUDENT_REGISTERED'
  | 'INVITATION_REGISTERED'
  | 'INVITATION_CREATED'
  | 'INVITATION_REVOKED'
  | 'USER_PROVISIONED'
  | 'PROFILE_UPDATED'
  | 'PASSWORD_CHANGED'
  | 'PASSWORD_RESET_BY_ADMIN'
  | 'EMAIL_VERIFIED'
  | 'REGISTRATION_REJECTED';

export interface AuthEvent {
  event: AuthEventName;
  outcome: 'SUCCESS' | 'FAILED';
  email?: string | null;
  userId?: string | null;
  role?: Role | null;
  /** Short machine reason (never a password, token or hash). */
  reason?: string | null;
  ip?: string | null;
}

/**
 * Best-effort audit write. Auditing must never turn a successful registration
 * into an error, so failures are swallowed after being counted.
 */
export async function record(db: D1Database, event: AuthEvent): Promise<void> {
  try {
    await db
      .prepare(
        `INSERT INTO auth_events (id, event, outcome, email, user_id, role, reason, ip, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        crypto.randomUUID(),
        event.event,
        event.outcome,
        event.email ?? null,
        event.userId ?? null,
        event.role ?? null,
        event.reason ?? null,
        event.ip ?? null,
        new Date().toISOString(),
      )
      .run();
  } catch (error) {
    console.error('auth_event_write_failed', {
      event: event.event,
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
