import type { D1Database, Role, UserRecord } from '../types';

export interface NewUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  isActive: number;
  emailVerifiedAt: string | null;
  subject?: string | null;
  gradeLevel?: string | null;
}

export interface UserSummaryRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  subject: string | null;
  grade_level: string | null;
  is_active: number;
  email_verified_at: string | null;
  created_at: string;
  last_login_at: string | null;
}

export async function findByEmail(db: D1Database, email: string): Promise<UserRecord | null> {
  return db.prepare('SELECT * FROM users WHERE email = ?').bind(email.trim().toLowerCase()).first<UserRecord>();
}

export async function findById(db: D1Database, id: string): Promise<UserRecord | null> {
  return db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserRecord>();
}

export async function touchLastLogin(db: D1Database, id: string, at: string): Promise<void> {
  await db.prepare('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?').bind(at, at, id).run();
}

export async function countByRole(db: D1Database): Promise<Record<Role | 'TOTAL', number>> {
  const rows = await db
    .prepare('SELECT role, COUNT(*) AS count FROM users GROUP BY role')
    .all<{ role: Role; count: number }>();
  const totals: Record<Role | 'TOTAL', number> = { ADMIN: 0, TEACHER: 0, STUDENT: 0, TOTAL: 0 };
  for (const row of rows.results ?? []) {
    totals[row.role] = row.count;
    totals.TOTAL += row.count;
  }
  return totals;
}

/** Inserts a user. The caller has already normalised the email; the unique
 *  index on LOWER(email) is the concurrency-safe duplicate guard. */
export async function create(db: D1Database, user: NewUser): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO users
        (id, name, email, password_hash, role, is_active, subject, grade_level, email_verified_at, last_login_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
    )
    .bind(
      user.id,
      user.name,
      user.email.trim().toLowerCase(),
      user.passwordHash,
      user.role,
      user.isActive,
      user.subject ?? null,
      user.gradeLevel ?? null,
      user.emailVerifiedAt,
      now,
      now,
    )
    .run();
}

export async function markEmailVerified(db: D1Database, id: string): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare('UPDATE users SET email_verified_at = ?, is_active = 1, updated_at = ? WHERE id = ?')
    .bind(now, now, id)
    .run();
}

export async function updateProfile(
  db: D1Database,
  id: string,
  fields: { name: string; subject: string | null; gradeLevel: string | null },
): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare('UPDATE users SET name = ?, subject = ?, grade_level = ?, updated_at = ? WHERE id = ?')
    .bind(fields.name, fields.subject, fields.gradeLevel, now, id)
    .run();
}

export async function updatePassword(db: D1Database, id: string, passwordHash: string): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
    .bind(passwordHash, now, id)
    .run();
}

export async function listRecent(db: D1Database, limit = 100): Promise<UserSummaryRow[]> {
  const rows = await db
    .prepare(
      `SELECT id, name, email, role, subject, grade_level, is_active, email_verified_at, created_at, last_login_at
         FROM users
        ORDER BY created_at DESC, name ASC
        LIMIT ?`,
    )
    .bind(limit)
    .all<UserSummaryRow>();
  return rows.results ?? [];
}

/** D1 surfaces unique-index violations as a message containing this text. */
export function isUniqueViolation(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /UNIQUE constraint failed/i.test(message);
}
