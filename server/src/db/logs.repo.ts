import type { ActivityLogRow, D1Database, InputSource, LogStatus, Role } from '../types';

export interface NewLog {
  id: string;
  userId: string | null;
  userEmail: string;
  userName: string | null;
  userRole: Role | null;
  conversationId: string | null;
  messageId: string | null;
  promptText: string | null;
  responseText: string | null;
  status: LogStatus;
  errorCode?: string | null;
  errorMessage?: string | null;
  source?: InputSource | null;
  provider?: string | null;
  model?: string | null;
  latencyMs?: number | null;
  tokensIn?: number | null;
  tokensOut?: number | null;
  requestId?: string | null;
  createdAt: string;
}

export async function insert(db: D1Database, log: NewLog): Promise<void> {
  await db
    .prepare(
      `INSERT INTO activity_logs
        (id, user_id, user_email, user_name, user_role, conversation_id, message_id, prompt_text, response_text,
         status, error_code, error_message, source, provider, model, latency_ms, tokens_in, tokens_out, request_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      log.id,
      log.userId,
      log.userEmail,
      log.userName,
      log.userRole,
      log.conversationId,
      log.messageId,
      log.promptText,
      log.responseText,
      log.status,
      log.errorCode ?? null,
      log.errorMessage ?? null,
      log.source ?? null,
      log.provider ?? null,
      log.model ?? null,
      log.latencyMs ?? null,
      log.tokensIn ?? null,
      log.tokensOut ?? null,
      log.requestId ?? null,
      log.createdAt,
    )
    .run();
}

export interface LogFilters {
  page: number;
  pageSize: number;
  role?: Role;
  status?: LogStatus;
  userId?: string;
  from?: string;
  to?: string;
  q?: string;
  sort: 'newest' | 'oldest';
}

function buildWhere(filters: LogFilters): { clause: string; values: unknown[] } {
  const parts: string[] = [];
  const values: unknown[] = [];

  if (filters.role) {
    parts.push('user_role = ?');
    values.push(filters.role);
  }
  if (filters.status) {
    parts.push('status = ?');
    values.push(filters.status);
  }
  if (filters.userId) {
    parts.push('user_id = ?');
    values.push(filters.userId);
  }
  if (filters.from) {
    parts.push('created_at >= ?');
    values.push(filters.from);
  }
  if (filters.to) {
    parts.push('created_at <= ?');
    values.push(filters.to);
  }
  if (filters.q) {
    parts.push('(LOWER(prompt_text) LIKE ? OR LOWER(response_text) LIKE ? OR LOWER(user_email) LIKE ? OR LOWER(user_name) LIKE ?)');
    const needle = `%${filters.q.toLowerCase()}%`;
    values.push(needle, needle, needle, needle);
  }

  return { clause: parts.length ? `WHERE ${parts.join(' AND ')}` : '', values };
}

export async function list(
  db: D1Database,
  filters: LogFilters,
): Promise<{ rows: ActivityLogRow[]; total: number }> {
  const { clause, values } = buildWhere(filters);
  const order = filters.sort === 'oldest' ? 'ASC' : 'DESC';
  const offset = (filters.page - 1) * filters.pageSize;

  const countRow = await db
    .prepare(`SELECT COUNT(*) AS count FROM activity_logs ${clause}`)
    .bind(...values)
    .first<{ count: number }>();

  const rows = await db
    .prepare(`SELECT * FROM activity_logs ${clause} ORDER BY created_at ${order}, id ${order} LIMIT ? OFFSET ?`)
    .bind(...values, filters.pageSize, offset)
    .all<ActivityLogRow>();

  return { rows: rows.results ?? [], total: countRow?.count ?? 0 };
}

export async function findById(db: D1Database, id: string): Promise<ActivityLogRow | null> {
  return db.prepare('SELECT * FROM activity_logs WHERE id = ?').bind(id).first<ActivityLogRow>();
}

export interface RawAggregates {
  total: number;
  success: number;
  failed: number;
  avgLatency: number | null;
  students: number;
  teachers: number;
  admins: number;
}

export async function aggregates(db: D1Database, since: string | null): Promise<RawAggregates> {
  const scoped = since ? 'WHERE created_at >= ?' : '';
  const bind = since ? [since] : [];
  const [totals, byStatus, byRole, latency] = await db.batch([
    db.prepare(`SELECT COUNT(*) AS total FROM activity_logs ${scoped}`).bind(...bind),
    db.prepare(`SELECT status, COUNT(*) AS count FROM activity_logs ${scoped} GROUP BY status`).bind(...bind),
    db.prepare(`SELECT user_role AS role, COUNT(*) AS count FROM activity_logs ${scoped} GROUP BY user_role`).bind(...bind),
    db.prepare(`SELECT AVG(latency_ms) AS avg FROM activity_logs ${scoped ? `${scoped} AND` : 'WHERE'} status = 'SUCCESS'`).bind(...bind),
  ]);

  const totalRow = (totals?.results as { total: number }[] | undefined)?.[0];
  const statusRows = (byStatus?.results as { status: string; count: number }[] | undefined) ?? [];
  const roleRows = (byRole?.results as { role: string | null; count: number }[] | undefined) ?? [];
  const latencyRow = (latency?.results as { avg: number | null }[] | undefined)?.[0];

  const success = statusRows.find((r) => r.status === 'SUCCESS')?.count ?? 0;
  const failed = statusRows.find((r) => r.status === 'FAILED')?.count ?? 0;

  return {
    total: totalRow?.total ?? 0,
    success,
    failed,
    avgLatency: latencyRow?.avg ?? null,
    students: roleRows.find((r) => r.role === 'STUDENT')?.count ?? 0,
    teachers: roleRows.find((r) => r.role === 'TEACHER')?.count ?? 0,
    admins: roleRows.find((r) => r.role === 'ADMIN')?.count ?? 0,
  };
}

export async function dailySeries(
  db: D1Database,
  sinceIso: string,
): Promise<{ day: string; total: number; failed: number }[]> {
  const result = await db
    .prepare(
      `SELECT substr(created_at, 1, 10) AS day,
              COUNT(*) AS total,
              SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END) AS failed
         FROM activity_logs
        WHERE created_at >= ?
        GROUP BY day
        ORDER BY day ASC`,
    )
    .bind(sinceIso)
    .all<{ day: string; total: number; failed: number }>();
  return result.results ?? [];
}

export async function recent(db: D1Database, limit: number): Promise<ActivityLogRow[]> {
  const result = await db
    .prepare('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT ?')
    .bind(limit)
    .all<ActivityLogRow>();
  return result.results ?? [];
}
