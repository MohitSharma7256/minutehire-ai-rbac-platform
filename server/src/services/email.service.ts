import type { Env } from '../types';

/**
 * Provider-ready transactional email.
 *
 * No provider is configured in this deployment, so signup does NOT claim that a
 * verification email was sent. When EMAIL_PROVIDER=resend plus RESEND_API_KEY
 * and EMAIL_FROM are set, delivery is real and new accounts must verify before
 * they can sign in. See docs/submission.md ("Email verification") for the
 * required environment variables.
 */
export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailConfig {
  provider: 'resend';
  apiKey: string;
  from: string;
}

export function emailConfig(env: Env): EmailConfig | null {
  const provider = (env.EMAIL_PROVIDER ?? '').trim().toLowerCase();
  const apiKey = (env.RESEND_API_KEY ?? '').trim();
  const from = (env.EMAIL_FROM ?? '').trim();
  if (provider !== 'resend' || !apiKey || !from) return null;
  return { provider: 'resend', apiKey, from };
}

export function isEmailConfigured(env: Env): boolean {
  return emailConfig(env) !== null;
}

export async function sendEmail(env: Env, message: EmailMessage): Promise<boolean> {
  const config = emailConfig(env);
  if (!config) return false;

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        ...(message.html ? { html: message.html } : {}),
      }),
    });

    if (!response.ok) {
      // Status only — never the message body (it can echo the recipient/token).
      console.error('email_delivery_failed', { status: response.status });
      return false;
    }
    return true;
  } catch (error) {
    console.error('email_delivery_error', {
      message: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}
