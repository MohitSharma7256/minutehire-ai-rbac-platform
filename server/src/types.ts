// Minimal structural types for the Cloudflare D1 binding and Worker environment.
// Declared locally so the project does not depend on @cloudflare/workers-types.

export interface D1Result<T = unknown> {
  results?: T[];
  success: boolean;
  meta?: { duration?: number; changes?: number; last_row_id?: number };
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = unknown>(): Promise<T | null>;
  all<T = unknown>(): Promise<D1Result<T>>;
  run(): Promise<D1Result<unknown>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<D1Result<unknown>[]>;
  exec(query: string): Promise<{ count: number; duration: number }>;
}

export interface Fetcher {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  JWT_SECRET: string;
  OPENROUTER_API_KEY?: string;
  SARVAM_API_KEY?: string;
  AI_PROVIDER?: string;
  AI_MODEL?: string;
  AI_FALLBACK_MODELS?: string;
  SARVAM_MODEL?: string;
  APP_ORIGIN?: string;
  ENVIRONMENT?: string;
  /** Optional transactional email (e.g. EMAIL_PROVIDER=resend). Without it,
   *  email verification is unavailable and self-registration activates at once. */
  EMAIL_PROVIDER?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
}

export type Role = 'ADMIN' | 'TEACHER' | 'STUDENT';
export type LogStatus = 'SUCCESS' | 'FAILED';
export type InputSource = 'VOICE' | 'TEXT';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  is_active: number;
  subject: string | null;
  grade_level: string | null;
  last_login_at: string | null;
  email_verified_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  subject?: string | null;
  gradeLevel?: string | null;
}

export interface ConversationRow {
  id: string;
  user_id: string;
  title: string;
  role_context: Role;
  created_at: string;
  updated_at: string;
}

export interface MessageRow {
  id: string;
  conversation_id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  source: InputSource;
  client_message_id: string | null;
  provider: string | null;
  model: string | null;
  tokens_in: number | null;
  tokens_out: number | null;
  latency_ms: number | null;
  created_at: string;
}

export interface ActivityLogRow {
  id: string;
  user_id: string | null;
  user_email: string;
  user_name: string | null;
  user_role: Role | null;
  conversation_id: string | null;
  message_id: string | null;
  prompt_text: string | null;
  response_text: string | null;
  status: LogStatus;
  error_code: string | null;
  error_message: string | null;
  source: InputSource | null;
  provider: string | null;
  model: string | null;
  latency_ms: number | null;
  tokens_in: number | null;
  tokens_out: number | null;
  request_id: string | null;
  created_at: string;
}

export type AppBindings = { Bindings: Env; Variables: { user: SessionUser; requestId: string } };
