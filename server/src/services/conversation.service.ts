import type { Env, MessageRow, SessionUser } from '../types';
import * as conversationsRepo from '../db/conversations.repo';
import * as messagesRepo from '../db/messages.repo';
import { LIMITS } from '../config';
import { errors } from '../http/errors';

export interface ConversationDto {
  id: string;
  title: string;
  roleContext: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  preview: string | null;
}

export function toConversationDto(row: conversationsRepo.ConversationSummary): ConversationDto {
  return {
    id: row.id,
    title: row.title,
    roleContext: row.role_context,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    messageCount: row.message_count,
    preview: row.last_message ? row.last_message.slice(0, 140) : null,
  };
}

export function toMessageDto(row: MessageRow) {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    source: row.source,
    model: row.model,
    provider: row.provider,
    tokensIn: row.tokens_in,
    tokensOut: row.tokens_out,
    latencyMs: row.latency_ms,
    createdAt: row.created_at,
  };
}

export async function listMine(env: Env, user: SessionUser, limit: number): Promise<ConversationDto[]> {
  const rows = await conversationsRepo.listByUser(env.DB, user.id, limit);
  return rows.map(toConversationDto);
}

export async function create(env: Env, user: SessionUser, title?: string): Promise<ConversationDto> {
  const count = await conversationsRepo.countForUser(env.DB, user.id);
  if (count >= LIMITS.conversationsPerUser) throw errors.conversationLimit();

  const now = new Date().toISOString();
  const row = await conversationsRepo.create(env.DB, {
    id: crypto.randomUUID(),
    userId: user.id,
    title: title?.trim() || 'New conversation',
    roleContext: user.role,
    now,
  });

  return {
    id: row.id,
    title: row.title,
    roleContext: row.role_context,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    messageCount: 0,
    preview: null,
  };
}

export async function getOwnedConversation(env: Env, user: SessionUser, id: string) {
  const conversation = await conversationsRepo.findOwned(env.DB, id, user.id);
  if (!conversation) throw errors.notFound('We could not find that conversation.');
  const messages = await messagesRepo.listByConversation(env.DB, id, 100);
  return {
    conversation: {
      id: conversation.id,
      title: conversation.title,
      roleContext: conversation.role_context,
      createdAt: conversation.created_at,
      updatedAt: conversation.updated_at,
    },
    messages: messages.map(toMessageDto),
  };
}

export async function renameConversation(env: Env, user: SessionUser, id: string, title: string) {
  const conversation = await conversationsRepo.findOwned(env.DB, id, user.id);
  if (!conversation) throw errors.notFound('We could not find that conversation.');
  const now = new Date().toISOString();
  await conversationsRepo.rename(env.DB, id, user.id, title, now);
  return {
    id,
    title,
    roleContext: conversation.role_context,
    createdAt: conversation.created_at,
    updatedAt: now,
  };
}

export async function deleteConversation(env: Env, user: SessionUser, id: string): Promise<void> {
  const conversation = await conversationsRepo.findOwned(env.DB, id, user.id);
  if (!conversation) throw errors.notFound('We could not find that conversation.');
  await conversationsRepo.remove(env.DB, id, user.id);
}
