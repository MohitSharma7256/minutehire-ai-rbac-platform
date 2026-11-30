import type { ConversationRow, D1Database, Role } from '../types';

export interface ConversationSummary {
  id: string;
  title: string;
  role_context: Role;
  created_at: string;
  updated_at: string;
  message_count: number;
  last_message: string | null;
}

export async function listByUser(db: D1Database, userId: string, limit: number): Promise<ConversationSummary[]> {
  const result = await db
    .prepare(
      `SELECT c.id, c.title, c.role_context, c.created_at, c.updated_at,
              COUNT(m.id) AS message_count,
              (SELECT content FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) AS last_message
         FROM conversations c
         LEFT JOIN messages m ON m.conversation_id = c.id
        WHERE c.user_id = ?
        GROUP BY c.id
        ORDER BY c.updated_at DESC
        LIMIT ?`,
    )
    .bind(userId, limit)
    .all<ConversationSummary>();
  return result.results ?? [];
}

export async function create(
  db: D1Database,
  input: { id: string; userId: string; title: string; roleContext: Role; now: string },
): Promise<ConversationRow> {
  await db
    .prepare(
      `INSERT INTO conversations (id, user_id, title, role_context, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(input.id, input.userId, input.title, input.roleContext, input.now, input.now)
    .run();
  return {
    id: input.id,
    user_id: input.userId,
    title: input.title,
    role_context: input.roleContext,
    created_at: input.now,
    updated_at: input.now,
  };
}

/** Ownership is part of the WHERE clause: a foreign id is indistinguishable from a missing one. */
export async function findOwned(db: D1Database, id: string, userId: string): Promise<ConversationRow | null> {
  return db
    .prepare('SELECT * FROM conversations WHERE id = ? AND user_id = ?')
    .bind(id, userId)
    .first<ConversationRow>();
}

export async function rename(db: D1Database, id: string, userId: string, title: string, now: string): Promise<void> {
  await db
    .prepare('UPDATE conversations SET title = ?, updated_at = ? WHERE id = ? AND user_id = ?')
    .bind(title, now, id, userId)
    .run();
}

export async function touch(db: D1Database, id: string, now: string, title?: string): Promise<void> {
  if (title) {
    await db.prepare('UPDATE conversations SET updated_at = ?, title = ? WHERE id = ?').bind(now, title, id).run();
    return;
  }
  await db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').bind(now, id).run();
}

export async function remove(db: D1Database, id: string, userId: string): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM messages WHERE conversation_id = ?').bind(id),
    db.prepare('DELETE FROM conversations WHERE id = ? AND user_id = ?').bind(id, userId),
  ]);
}

export async function countForUser(db: D1Database, userId: string): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS count FROM conversations WHERE user_id = ?')
    .bind(userId)
    .first<{ count: number }>();
  return row?.count ?? 0;
}

export async function countAll(db: D1Database): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS count FROM conversations').first<{ count: number }>();
  return row?.count ?? 0;
}
