import type { D1Database, Role } from '../types';

export interface InvitationRow {
  id: string;
  token_hash: string;
  email: string;
  role: Role;
  subject: string | null;
  invited_by: string | null;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

export async function create(
  db: D1Database,
  invitation: {
    id: string;
    tokenHash: string;
    email: string;
    role: Role;
    subject?: string | null;
    invitedBy: string;
    expiresAt: string;
    createdAt: string;
  },
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO role_invitations (id, token_hash, email, role, subject, invited_by, expires_at, used_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
    )
    .bind(
      invitation.id,
      invitation.tokenHash,
      invitation.email,
      invitation.role,
      invitation.subject ?? null,
      invitation.invitedBy,
      invitation.expiresAt,
      invitation.createdAt,
    )
    .run();
}

export async function findByTokenHash(db: D1Database, tokenHash: string): Promise<InvitationRow | null> {
  return db
    .prepare('SELECT * FROM role_invitations WHERE token_hash = ?')
    .bind(tokenHash)
    .first<InvitationRow>();
}

export async function list(db: D1Database, limit = 50): Promise<InvitationRow[]> {
  const rows = await db
    .prepare('SELECT * FROM role_invitations ORDER BY created_at DESC LIMIT ?')
    .bind(limit)
    .all<InvitationRow>();
  return rows.results ?? [];
}

/** Atomically marks an invitation used. Returns false when it was already used
 *  or expired, which is what makes single-use guaranteed under concurrency. */
export async function claim(db: D1Database, id: string, now: string): Promise<boolean> {
  const result = await db
    .prepare('UPDATE role_invitations SET used_at = ? WHERE id = ? AND used_at IS NULL AND expires_at > ?')
    .bind(now, id, now)
    .run();
  return (result.meta?.changes ?? 0) === 1;
}

/** Compensates a claim when the following user insert fails. */
export async function release(db: D1Database, id: string, usedAt: string): Promise<void> {
  await db
    .prepare('UPDATE role_invitations SET used_at = NULL WHERE id = ? AND used_at = ?')
    .bind(id, usedAt)
    .run();
}

export async function revoke(db: D1Database, id: string, now: string): Promise<boolean> {
  const result = await db
    .prepare('DELETE FROM role_invitations WHERE id = ? AND used_at IS NULL AND expires_at > ?')
    .bind(id, now)
    .run();
  return (result.meta?.changes ?? 0) === 1;
}

export async function countOpenForEmail(db: D1Database, email: string, now: string): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS count FROM role_invitations WHERE email = ? AND used_at IS NULL AND expires_at > ?')
    .bind(email, now)
    .first<{ count: number }>();
  return row?.count ?? 0;
}
