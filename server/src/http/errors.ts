// Error taxonomy. Every failure that leaves the API is one of these codes,
// which keeps HTTP statuses, Swagger documentation and UI messages aligned.

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'ROLE_FORBIDDEN'
  | 'INVALID_ORIGIN'
  | 'ACCOUNT_DISABLED'
  | 'EMAIL_IN_USE'
  | 'INVITATION_INVALID'
  | 'TOKEN_INVALID'
  | 'EMAIL_NOT_VERIFIED'
  | 'EMAIL_NOT_CONFIGURED'
  | 'NOT_FOUND'
  | 'CONVERSATION_LIMIT'
  | 'CONVERSATION_MESSAGE_LIMIT'
  | 'DUPLICATE_MESSAGE'
  | 'RATE_LIMITED'
  | 'AI_NOT_CONFIGURED'
  | 'AI_RATE_LIMITED'
  | 'AI_UNAVAILABLE'
  | 'AI_UPSTREAM_ERROR'
  | 'AI_TIMEOUT'
  | 'AI_EMPTY_RESPONSE'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export interface FieldIssue {
  field: string;
  message: string;
}

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details: FieldIssue[];
  readonly extra: Record<string, unknown>;
  readonly retryable: boolean;

  constructor(
    code: ErrorCode,
    status: number,
    message: string,
    options: { details?: FieldIssue[]; extra?: Record<string, unknown>; retryable?: boolean } = {},
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.details = options.details ?? [];
    this.extra = options.extra ?? {};
    this.retryable = options.retryable ?? false;
  }
}

export const errors = {
  validation: (details: FieldIssue[]) =>
    new AppError('VALIDATION_ERROR', 400, 'Some fields need attention.', { details }),
  unauthenticated: (message = 'Your session has expired. Please sign in again.') =>
    new AppError('UNAUTHENTICATED', 401, message),
  invalidCredentials: () =>
    new AppError('INVALID_CREDENTIALS', 401, 'Email or password is incorrect.'),
  forbidden: (message = 'Your role does not have access to this area.') =>
    new AppError('ROLE_FORBIDDEN', 403, message),
  invalidOrigin: () => new AppError('INVALID_ORIGIN', 403, 'Request blocked for security reasons.'),
  disabled: () => new AppError('ACCOUNT_DISABLED', 403, 'This account has been disabled.'),
  emailInUse: () =>
    new AppError(
      'EMAIL_IN_USE',
      409,
      'An account already exists for that email. Sign in instead, or use a different address.',
    ),
  /** One generic code for expired, used, revoked and unknown invitations so a
   *  caller cannot learn which of those applies. */
  invitationInvalid: () =>
    new AppError(
      'INVITATION_INVALID',
      400,
      'This invitation link is invalid, already used or expired. Ask an administrator for a new one.',
    ),
  tokenInvalid: () =>
    new AppError('TOKEN_INVALID', 400, 'This verification link is invalid or has expired.'),
  emailNotVerified: () =>
    new AppError(
      'EMAIL_NOT_VERIFIED',
      403,
      'Verify your email address before signing in. Check your inbox for the verification link.',
    ),
  emailNotConfigured: () =>
    new AppError(
      'EMAIL_NOT_CONFIGURED',
      503,
      'Email delivery is not configured for this deployment, so verification messages cannot be sent.',
    ),
  notFound: (message = 'We could not find what you were looking for.') =>
    new AppError('NOT_FOUND', 404, message),
  conversationLimit: () =>
    new AppError('CONVERSATION_LIMIT', 409, 'You have reached the conversation limit. Delete one to continue.'),
  conversationMessageLimit: (limit: number) =>
    new AppError(
      'CONVERSATION_MESSAGE_LIMIT',
      409,
      `This conversation has reached its ${limit}-message limit. Start a new conversation to continue.`,
    ),
  duplicate: () => new AppError('DUPLICATE_MESSAGE', 409, 'This message was already sent.'),
  rateLimited: (retryAfterSeconds: number) =>
    new AppError('RATE_LIMITED', 429, `Too many requests. Try again in ${retryAfterSeconds}s.`, {
      extra: { retryAfterSeconds },
    }),
  aiNotConfigured: () =>
    new AppError('AI_NOT_CONFIGURED', 503, 'The AI provider is not configured for this deployment.'),
  aiRateLimited: () =>
    new AppError('AI_RATE_LIMITED', 503, 'The assistant is receiving too many requests right now.', {
      retryable: true,
    }),
  aiUnavailable: () =>
    new AppError('AI_UNAVAILABLE', 503, 'The assistant is temporarily unavailable.', { retryable: true }),
  aiUpstream: (message = 'The assistant could not complete that request.') =>
    new AppError('AI_UPSTREAM_ERROR', 502, message, { retryable: true }),
  aiTimeout: () =>
    new AppError('AI_TIMEOUT', 504, 'The assistant took too long to answer.', { retryable: true }),
  aiEmpty: () =>
    new AppError('AI_EMPTY_RESPONSE', 502, 'The assistant returned an empty response.', { retryable: true }),
  serviceUnavailable: () => new AppError('SERVICE_UNAVAILABLE', 503, 'A dependent service is unavailable.'),
  invalidInvitationRole: () =>
    new AppError('VALIDATION_ERROR', 400, 'Invitations can only be issued for teacher accounts.'),
  userLimit: () =>
    new AppError('VALIDATION_ERROR', 409, 'An account with that email already exists.'),
  internal: (message = 'Something went wrong on our side.') =>
    new AppError('INTERNAL_ERROR', 500, message),
};
