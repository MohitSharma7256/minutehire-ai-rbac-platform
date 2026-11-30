import type { D1Database } from '../types';

export interface VerificationRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: string;
  consumed_at: string | null;
  created_at: string;
}

export async function create(
  db: D1Database,
  token: { id: string; userId: string; tokenHash: string; expiresAt: string; createdAt: string },
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO email_verification_tokens (id, user_id, token_hash, expires_at, consumed_at, created_at)
       VALUES (?, ?, ?, ?, NULL, ?)`,
    )
    .bind(token.id, token.userId, token.tokenHash, token.expiresAt, token.createdAt)
    .run();
}

export async function findActiveByTokenHash(db: D1Database, tokenHash: string): Promise<VerificationRow | null> {
  return db
    .prepare('SELECT * FROM email_verification_tokens WHERE token_hash = ? AND consumed_at IS NULL')
    .bind(tokenHash)
    .first<VerificationRow>();
}

/** Single-use consumption; only one concurrent caller can win. */
export async function consume(db: D1Database, id: string, now: string): Promise<boolean> {
  const result = await db
    .prepare('UPDATE email_verification_tokens SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL')
    .bind(now, id)
    .run();
  return (result.meta?.changes ?? 0) === 1;
}

export async function latestForUser(db: D1Database, userId: string): Promise<VerificationRow | null> {
  return db
    .prepare('SELECT * FROM email_verification_tokens WHERE user_id = ? ORDER BY created_at DESC LIMIT 1')
    .bind(userId)
    .first<VerificationRow>();
}

export async function countSince(db: D1Database, userId: string, since: string): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS count FROM email_verification_tokens WHERE user_id = ? AND created_at >= ?')
    .bind(userId, since)
    .first<{ count: number }>();
  return row?.count ?? 0;
}
