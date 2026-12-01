import { z } from 'zod';
import { AppError } from '../http/errors';

export const loginSchema = z
  .object({
    email: z.string().trim().min(3).max(254).email('Enter a valid email address.'),
    password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  })
  .strict();

/** Shared strength policy for every new password (10+, mixed case, digit). */
export const strongPasswordSchema = z
  .string()
  .min(10, 'Use at least 10 characters.')
  .max(128, 'Passwords are limited to 128 characters.')
  .refine((value) => /[a-z]/.test(value), 'Include a lowercase letter.')
  .refine((value) => /[A-Z]/.test(value), 'Include an uppercase letter.')
  .refine((value) => /[0-9]/.test(value), 'Include a number.');

const emailSchema = z.string().trim().min(3).max(254).email('Enter a valid email address.');

/**
 * Public student sign-up. `.strict()` rejects any role field, so a client cannot
 * ask for ADMIN/TEACHER: the server assigns STUDENT in the service layer.
 */
export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your full name.').max(80, 'Keep your name under 80 characters.'),
    email: emailSchema,
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password.'),
    termsAccepted: z.literal(true, {
      errorMap: () => ({ message: 'Accept the terms to create an account.' }),
    }),
  })
  .strict()
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

/** Invitation sign-up: the email and role come from the invitation, not the body. */
export const invitationRegisterSchema = z
  .object({
    token: z.string().trim().min(16, 'This invitation link is incomplete.').max(128),
    fullName: z.string().trim().min(2, 'Enter your full name.').max(80, 'Keep your name under 80 characters.'),
    subject: z.string().trim().max(80, 'Keep subject under 80 characters.').optional(),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password.'),
    termsAccepted: z.literal(true, {
      errorMap: () => ({ message: 'Accept the terms to create an account.' }),
    }),
  })
  .strict()
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const invitationTokenSchema = z
  .object({ token: z.string().trim().min(16, 'This invitation link is incomplete.').max(128) })
  .strict();

export const verifyEmailSchema = z
  .object({ token: z.string().trim().min(16, 'This verification link is incomplete.').max(128) })
  .strict();

export const resendVerificationSchema = z.object({ email: emailSchema }).strict();

/** Admin-only account provisioning across all organisation roles. */
export const provisionUserSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter a full name.').max(80),
    email: emailSchema,
    password: strongPasswordSchema,
    role: z.enum(['STUDENT', 'TEACHER', 'ADMIN'], {
      errorMap: () => ({ message: 'Select a valid role.' }),
    }),
    subject: z.string().trim().max(80, 'Keep subject under 80 characters.').optional(),
    gradeLevel: z.string().trim().max(60, 'Keep grade level under 60 characters.').optional(),
  })
  .strict();

/** Admin-only teacher invitation. Admin creation happens by provisioning. */
export const createInvitationSchema = z
  .object({
    email: emailSchema,
    role: z.literal('TEACHER').default('TEACHER'),
    subject: z.string().trim().max(80, 'Keep subject under 80 characters.').optional(),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name.').max(80, 'Keep your name under 80 characters.'),
    subject: z.string().trim().max(80, 'Keep subject under 80 characters.').nullable().optional(),
    gradeLevel: z.string().trim().max(60, 'Keep grade level under 60 characters.').nullable().optional(),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.').max(128),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .strict()
  .refine((value) => value.newPassword === value.confirmPassword, {
    message: 'New passwords do not match.',
    path: ['confirmPassword'],
  });

export const adminResetPasswordSchema = z
  .object({
    newPassword: strongPasswordSchema,
  })
  .strict();

export const createConversationSchema = z
  .object({
    title: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

export const renameConversationSchema = z
  .object({
    title: z.string().trim().min(1, 'Give the conversation a title.').max(80, 'Keep titles under 80 characters.'),
  })
  .strict();

export const sendMessageSchema = z
  .object({
    content: z.string().trim().min(1, 'Write a message first.').max(2000, 'Messages are limited to 2000 characters.'),
    source: z.enum(['VOICE', 'TEXT']).default('TEXT'),
    clientMessageId: z.string().trim().min(8).max(64).optional(),
  })
  .strict();

export const conversationIdSchema = z.object({ id: z.string().uuid() });

export const logIdSchema = z.object({ id: z.string().uuid() });

export const logQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
    role: z.enum(['ADMIN', 'TEACHER', 'STUDENT']).optional(),
    status: z.enum(['SUCCESS', 'FAILED']).optional(),
    userId: z.string().trim().min(1).max(64).optional(),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
    q: z.string().trim().max(120).optional(),
    sort: z.enum(['newest', 'oldest']).default('newest'),
  })
  .strict()
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: 'The start date must be before the end date.',
    path: ['from'],
  });

export const listConversationsSchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(50).default(30),
  })
  .strict();

export const analyticsQuerySchema = z
  .object({
    days: z.coerce.number().int().min(1).max(90).default(14),
  })
  .strict();

/** Parses a payload with a Zod schema and converts failures into AppError. */
export function parse<S extends z.ZodTypeAny>(schema: S, payload: unknown): z.output<S> {
  const result = schema.safeParse(payload);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.length ? issue.path.join('.') : 'body',
      message: issue.message,
    }));
    throw new AppError('VALIDATION_ERROR', 400, 'Some fields need attention.', { details });
  }
  return result.data;
}

/** Parses query params from a URL into a plain object (repeated keys keep last). */
export function queryObject(url: string): Record<string, string> {
  const params = new URL(url).searchParams;
  const out: Record<string, string> = {};
  for (const [key, value] of params.entries()) out[key] = value;
  return out;
}
