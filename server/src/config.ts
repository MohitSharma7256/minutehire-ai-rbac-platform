import type { Role } from './types';

export interface SeedAccount {
  id: string;
  name: string;
  email: string;
  role: Role;
  subject?: string;
  gradeLevel?: string;
  passwordHash: string;
}

/**
 * Demo accounts provisioned idempotently on first boot.
 * Deterministic UUIDs keep active session JWTs valid even if an ephemeral
 * container restarts and re-seeds the database.
 * Only password *hashes* live here; plaintext credentials are documented
 * in docs/submission.md and never shipped to the browser.
 */
export const SEED_ACCOUNTS: SeedAccount[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    name: 'Avery Chen',
    email: 'admin@minutehire.ai',
    role: 'ADMIN',
    passwordHash:
      'pbkdf2$sha256$100000$TYe3C11WhEpx+EN5FT9oTA==$C1AlQ99DcMFKoXE0SXc8hxEKpFCKFLrGYOTfxUOgD/I=',
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    name: 'Priya Raman',
    email: 'teacher@minutehire.ai',
    role: 'TEACHER',
    subject: 'Biology',
    passwordHash:
      'pbkdf2$sha256$100000$MiMr4gq5BYFPHnTjDtrpRA==$uZwnF5ojurJOrqGjSh72c5+SpYBqo0Stx8IMjpTUZCI=',
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    name: 'Noah Fischer',
    email: 'student@minutehire.ai',
    role: 'STUDENT',
    gradeLevel: 'Grade 10',
    passwordHash:
      'pbkdf2$sha256$100000$2Ja/d7s3R9RgrH1FCbN0wQ==$OzwT3EjDFReuNF21QcNkwEswc4Ng6NX5kY7I46C9srQ=',
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    name: 'Mia Okafor',
    email: 'student2@minutehire.ai',
    role: 'STUDENT',
    gradeLevel: 'Grade 9',
    passwordHash:
      'pbkdf2$sha256$100000$W6WlaDwmpLeAwcFyzKIzZA==$wDXqrbkU6Cr2gWj3373eoskzUSDTULY7+6oSdmKSKW4=',
  },
];

/** Primary model first, then ordered fallbacks for resilience. */
export const DEFAULT_MODELS = [
  'baidu/ernie-5.5-flash-preview:free',
  'recursive/flint-v1.0:free',
  'particle-ai/particle-1:free',
];

export const LIMITS = {
  messageMaxChars: 2000,
  messageHistory: 12,
  historyCharBudget: 7000,
  messagesPerConversation: 50,
  conversationsPerUser: 60,
  loginAttempts: 6,
  loginWindowMs: 5 * 60 * 1000,
  messagesPerMinute: 20,
  logPageSizeMax: 100,
  aiTimeoutMs: 25_000,
  aiMaxTokens: 700,
};
