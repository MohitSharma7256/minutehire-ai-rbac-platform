import type { D1Database, InputSource, MessageRow } from '../types';

export interface NewMessage {
  id: string;
  conversationId: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  source: InputSource;
  clientMessageId?: string | null;
  provider?: string | null;
  model?: string | null;
  tokensIn?: number | null;
  tokensOut?: number | null;
  latencyMs?: number | null;
  createdAt: string;
}

export async function listByConversation(
  db: D1Database,
  conversationId: string,
  limit: number,
): Promise<MessageRow[]> {
  const result = await db
    .prepare(
      `SELECT * FROM (
         SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT ?
       ) ORDER BY created_at ASC`,
    )
    .bind(conversationId, limit)
    .all<MessageRow>();
  return result.results ?? [];
}

export async function insert(db: D1Database, message: NewMessage): Promise<MessageRow> {
  await db
    .prepare(
      `INSERT INTO messages
        (id, conversation_id, role, content, source, client_message_id, provider, model, tokens_in, tokens_out, latency_ms, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      message.id,
      message.conversationId,
      message.role,
      message.content,
      message.source,
      message.clientMessageId ?? null,
      message.provider ?? null,
      message.model ?? null,
      message.tokensIn ?? null,
      message.tokensOut ?? null,
      message.latencyMs ?? null,
      message.createdAt,
    )
    .run();
  return {
    id: message.id,
    conversation_id: message.conversationId,
    role: message.role,
    content: message.content,
    source: message.source,
    client_message_id: message.clientMessageId ?? null,
    provider: message.provider ?? null,
    model: message.model ?? null,
    tokens_in: message.tokensIn ?? null,
    tokens_out: message.tokensOut ?? null,
    latency_ms: message.latencyMs ?? null,
    created_at: message.createdAt,
  } as MessageRow;
}

export async function findByClientMessageId(
  db: D1Database,
  conversationId: string,
  clientMessageId: string,
): Promise<MessageRow | null> {
  return db
    .prepare('SELECT * FROM messages WHERE conversation_id = ? AND client_message_id = ?')
    .bind(conversationId, clientMessageId)
    .first<MessageRow>();
}

export async function findAssistantAfter(
  db: D1Database,
  conversationId: string,
  createdAt: string,
): Promise<MessageRow | null> {
  return db
    .prepare(
      `SELECT * FROM messages
        WHERE conversation_id = ? AND role = 'ASSISTANT' AND created_at >= ?
        ORDER BY created_at ASC LIMIT 1`,
    )
    .bind(conversationId, createdAt)
    .first<MessageRow>();
}

export async function countByConversation(db: D1Database, conversationId: string): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS count FROM messages WHERE conversation_id = ?')
    .bind(conversationId)
    .first<{ count: number }>();
  return row?.count ?? 0;
}

export async function countAll(db: D1Database): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS count FROM messages').first<{ count: number }>();
  return row?.count ?? 0;
}
