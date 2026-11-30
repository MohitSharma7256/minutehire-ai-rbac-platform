import type { Context } from 'hono';
import { AppError } from './errors';
import type { AppBindings } from '../types';

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export function ok<T>(c: Context<AppBindings>, data: T, meta?: Record<string, unknown>) {
  return c.json(meta ? { data, meta } : { data }, 200);
}

export function created<T>(c: Context<AppBindings>, data: T) {
  return c.json({ data }, 201);
}

export function fail(c: Context<AppBindings>, error: AppError) {
  return c.json(
    {
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
        ...error.extra,
        requestId: c.get('requestId') ?? null,
      },
    },
    error.status as 400,
  );
}

export function paginate(page: number, pageSize: number, total: number): Pagination {
  return {
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export function toPublicUser(row: {
  id: string;
  name: string;
  email: string;
  role: string;
  subject?: string | null;
  grade_level?: string | null;
  last_login_at?: string | null;
  created_at?: string;
}) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    subject: row.subject ?? null,
    gradeLevel: row.grade_level ?? null,
    lastLoginAt: row.last_login_at ?? null,
    createdAt: row.created_at ?? null,
  };
}
