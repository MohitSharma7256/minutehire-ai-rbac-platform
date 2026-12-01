import type { ActivityLogRow, Env, InputSource, MessageRow, SessionUser } from '../types';
import * as conversationsRepo from '../db/conversations.repo';
import * as messagesRepo from '../db/messages.repo';
import * as logsRepo from '../db/logs.repo';
import { buildSystemPrompt, trimHistory, type PromptMessage } from '../ai/prompts';
import { createProvider } from '../ai/provider';
import { AppError, errors } from '../http/errors';
import { LIMITS } from '../config';

export interface SendMessageInput {
  content: string;
  source: InputSource;
  clientMessageId?: string;
}

export interface SendMessageResult {
  userMessage: MessageRow;
  assistantMessage: MessageRow;
  conversation: {
    id: string;
    title: string;
    updatedAt: string;
  };
  meta: {
    provider: string;
    model: string;
    latencyMs: number;
    tokensIn: number | null;
    tokensOut: number | null;
    requestId: string;
  };
}

function deriveTitle(content: string, currentTitle: string): string | undefined {
  if (currentTitle !== 'New conversation') return undefined;
  const cleaned = content.replace(/\s+/g, ' ').trim();
  if (!cleaned) return undefined;
  return cleaned.length > 60 ? `${cleaned.slice(0, 57).trimEnd()}…` : cleaned;
}

/**
 * One AI turn:
 *   ownership -> dedupe -> persist user message -> call provider
 *   -> persist assistant message + SUCCESS log  (or FAILED log on error)
 * A provider failure never deletes the user's message and never returns a
 * fabricated reply.
 */
export async function sendMessage(
  env: Env,
  user: SessionUser,
  conversationId: string,
  input: SendMessageInput,
  requestId: string,
): Promise<SendMessageResult> {
  const conversation = await conversationsRepo.findOwned(env.DB, conversationId, user.id);
  if (!conversation) throw errors.notFound('We could not find that conversation.');

  let userMessage: MessageRow | null = null;

  if (input.clientMessageId) {
    const existing = await messagesRepo.findByClientMessageId(env.DB, conversationId, input.clientMessageId);
    if (existing) {
      const reply = await messagesRepo.findAssistantAfter(env.DB, conversationId, existing.created_at);
      if (reply) {
        // Idempotent replay: the caller retried, the turn already completed.
        return {
          userMessage: existing,
          assistantMessage: reply,
          conversation: {
            id: conversationId,
            title: conversation.title,
            updatedAt: conversation.updated_at,
          },
          meta: {
            provider: reply.provider ?? 'unknown',
            model: reply.model ?? 'unknown',
            latencyMs: reply.latency_ms ?? 0,
            tokensIn: reply.tokens_in,
            tokensOut: reply.tokens_out,
            requestId,
          },
        };
      }
      userMessage = existing;
    }
  }

  const now = new Date().toISOString();

  if (!userMessage) {
    const existingCount = await messagesRepo.countByConversation(env.DB, conversationId);
    if (existingCount >= LIMITS.messagesPerConversation) {
      throw errors.conversationMessageLimit(LIMITS.messagesPerConversation);
    }
    userMessage = await messagesRepo.insert(env.DB, {
      id: crypto.randomUUID(),
      conversationId,
      role: 'USER',
      content: input.content,
      source: input.source,
      clientMessageId: input.clientMessageId ?? null,
      createdAt: now,
    });
  }

  const nextTitle = deriveTitle(input.content, conversation.title);
  // Persist title and activity timestamp immediately so a provider error never leaves an untitled orphan.
  await conversationsRepo.touch(env.DB, conversationId, now, nextTitle);

  const history = await messagesRepo.listByConversation(env.DB, conversationId, LIMITS.messageHistory);
  const promptMessages: PromptMessage[] = trimHistory(
    history.map((message) => ({ role: message.role === 'USER' ? 'user' : 'assistant', content: message.content })),
  );

  const system = buildSystemPrompt(user, { subject: user.subject, gradeLevel: user.gradeLevel });
  const startedAt = Date.now();

  try {
    const provider = createProvider(env);
    const completion = await provider.complete({ system, messages: promptMessages });
    const latencyMs = Date.now() - startedAt;
    const assistantCreatedAt = new Date().toISOString();

    const assistantMessage = await messagesRepo.insert(env.DB, {
      id: crypto.randomUUID(),
      conversationId,
      role: 'ASSISTANT',
      content: completion.content,
      source: 'TEXT',
      provider: completion.provider,
      model: completion.model,
      tokensIn: completion.tokensIn,
      tokensOut: completion.tokensOut,
      latencyMs,
      createdAt: assistantCreatedAt,
    });

    await conversationsRepo.touch(env.DB, conversationId, assistantCreatedAt, nextTitle);

    const log: logsRepo.NewLog = {
      id: crypto.randomUUID(),
      userId: user.id,
      userEmail: user.email,
      userName: user.name,
      userRole: user.role,
      conversationId,
      messageId: assistantMessage.id,
      promptText: input.content,
      responseText: completion.content,
      status: 'SUCCESS',
      source: input.source,
      provider: completion.provider,
      model: completion.model,
      latencyMs,
      tokensIn: completion.tokensIn,
      tokensOut: completion.tokensOut,
      requestId,
      createdAt: assistantCreatedAt,
    };

    // Logging is best-effort relative to the reply: an audit hiccup must not
    // swallow a successful answer.
    try {
      await logsRepo.insert(env.DB, log);
    } catch (logError) {
      console.error('activity_log_write_failed', { requestId, error: String(logError) });
    }

    return {
      userMessage,
      assistantMessage,
      conversation: {
        id: conversationId,
        title: nextTitle ?? conversation.title,
        updatedAt: assistantCreatedAt,
      },
      meta: {
        provider: completion.provider,
        model: completion.model,
        latencyMs,
        tokensIn: completion.tokensIn,
        tokensOut: completion.tokensOut,
        requestId,
      },
    };
  } catch (error) {
    const latencyMs = Date.now() - startedAt;
    const appError =
      error instanceof AppError
        ? error
        : new AppError('INTERNAL_ERROR', 500, 'The assistant request failed unexpectedly.');

    try {
      const failedAt = new Date().toISOString();
      await logsRepo.insert(env.DB, {
        id: crypto.randomUUID(),
        userId: user.id,
        userEmail: user.email,
        userName: user.name,
        userRole: user.role,
        conversationId,
        messageId: userMessage.id,
        promptText: input.content,
        responseText: null,
        status: 'FAILED',
        errorCode: appError.code,
        errorMessage: appError.message,
        source: input.source,
        provider: 'openrouter',
        model: env.AI_MODEL ?? null,
        latencyMs,
        requestId,
        createdAt: failedAt,
      });
    } catch (logError) {
      console.error('activity_log_write_failed', { requestId, error: String(logError) });
    }

    throw new AppError(appError.code, appError.status, appError.message, {
      details: appError.details,
      retryable: appError.retryable,
      extra: { ...appError.extra, userMessageId: userMessage.id, conversationId },
    });
  }
}

export function toLogDto(row: ActivityLogRow) {
  return {
    id: row.id,
    userId: row.user_id,
    user: { name: row.user_name, email: row.user_email },
    userRole: row.user_role,
    conversationId: row.conversation_id,
    messageId: row.message_id,
    promptText: row.prompt_text,
    responseText: row.response_text,
    status: row.status,
    errorCode: row.error_code,
    errorMessage: row.error_message,
    source: row.source,
    provider: row.provider,
    model: row.model,
    latencyMs: row.latency_ms,
    tokensIn: row.tokens_in,
    tokensOut: row.tokens_out,
    requestId: row.request_id,
    createdAt: row.created_at,
  };
}
