export interface FieldIssue {
  field: string;
  message: string;
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: FieldIssue[];
  readonly requestId?: string;
  readonly retryable: boolean;
  readonly extra: Record<string, unknown>;

  constructor(
    code: string,
    status: number,
    message: string,
    options: { details?: FieldIssue[]; requestId?: string; retryable?: boolean; extra?: Record<string, unknown> } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = options.details ?? [];
    this.requestId = options.requestId;
    this.retryable = options.retryable ?? false;
    this.extra = options.extra ?? {};
  }

  get fieldMessage(): string | null {
    return this.details[0]?.message ?? null;
  }
}

export interface Envelope<T> {
  data: T;
  meta?: Record<string, unknown>;
}

export const API_BASE = '/api/v1';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<Envelope<T>> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'same-origin',
      headers: options.body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') throw error;
    throw new ApiError('NETWORK_ERROR', 0, 'We could not reach the server. Check your connection and try again.', {
      retryable: true,
    });
  }

  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const body = payload as { error?: { code?: string; message?: string; details?: FieldIssue[]; requestId?: string; retryable?: boolean } } | null;
    const error = body?.error;
    throw new ApiError(
      error?.code ?? 'INTERNAL_ERROR',
      response.status,
      error?.message ?? 'Something went wrong. Please try again.',
      {
        details: error?.details,
        requestId: error?.requestId,
        retryable: error?.retryable ?? response.status >= 500,
        extra: (body?.error ?? {}) as Record<string, unknown>,
      },
    );
  }

  return (payload ?? { data: null }) as Envelope<T>;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}
