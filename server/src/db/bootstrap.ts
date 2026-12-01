import schemaSql from '../../migrations/001_init.sql';
import { SEED_ACCOUNTS } from '../config';
import type { Env } from '../types';

let bootstrapPromise: Promise<void> | null = null;

/**
 * Applies the schema (idempotent DDL) and provisions demo accounts once per
 * isolate. D1 has no CLI access at runtime in this deployment, so the Worker
 * owns schema creation; the same SQL lives in server/migrations for review.
 */
export function ensureBootstrapped(env: Env): Promise<void> {
  if (!bootstrapPromise) {
    bootstrapPromise = run(env).catch((error) => {
      bootstrapPromise = null;
      throw error;
    });
  }
  return bootstrapPromise;
}

/** D1's exec() rejects scripts that start with comments and is not ideal for
 *  idempotent DDL, so the migration is split into individual statements. */
function statementsFrom(sql: string): string[] {
  return sql
    .split(';')
    .map((chunk) =>
      chunk
        .split('\n')
        .filter((line) => !line.trim().startsWith('--'))
        .join('\n')
        .trim(),
    )
    .filter((chunk) => chunk.length > 0);
}

/** Columns added after the first release. SQLite has no
 *  `ADD COLUMN IF NOT EXISTS`, so each is attempted and an "already exists"
 *  failure is ignored. Data in existing rows is never touched. */
const OPTIONAL_COLUMNS = [
  'ALTER TABLE users ADD COLUMN email_verified_at TEXT',
  'ALTER TABLE role_invitations ADD COLUMN subject TEXT',
];

async function run(env: Env): Promise<void> {
  const statements = statementsFrom(schemaSql);
  await env.DB.batch(statements.map((statement) => env.DB.prepare(statement)));

  for (const statement of OPTIONAL_COLUMNS) {
    try {
      await env.DB.prepare(statement).run();
    } catch {
      // Column already present on this database.
    }
  }

  const existing = await env.DB.prepare('SELECT COUNT(*) AS count FROM users').first<{ count: number }>();
  if ((existing?.count ?? 0) > 0) return;

  const now = new Date().toISOString();
  const seedStatements = SEED_ACCOUNTS.map((account) =>
    env.DB.prepare(
      `INSERT OR IGNORE INTO users (id, name, email, password_hash, role, is_active, subject, grade_level, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
    ).bind(
      account.id,
      account.name,
      account.email,
      account.passwordHash,
      account.role,
      account.subject ?? null,
      account.gradeLevel ?? null,
      now,
      now,
    ),
  );

  if (seedStatements.length) await env.DB.batch(seedStatements);
}
