import { Hono } from 'hono';
import type { AppBindings } from '../types';
import { FixedWindowLimiter, requireAuth, requireRole } from '../auth/guards';
import {
  conversationIdSchema,
  createConversationSchema,
  listConversationsSchema,
  parse,
  queryObject,
  renameConversationSchema,
  sendMessageSchema,
} from '../validation/schemas';
import * as conversationService from '../services/conversation.service';
import { sendMessage } from '../services/message.service';
import { created, ok } from '../http/respond';
import { LIMITS } from '../config';
import { errors } from '../http/errors';

const messageLimiter = new FixedWindowLimiter(LIMITS.messagesPerMinute, 60_000);

export const conversationRoutes = new Hono<AppBindings>();

// Every authenticated role gets a private conversation workspace. Cross-user
// reads stay impossible because every query is scoped to the session user.
conversationRoutes.use('*', requireAuth, requireRole('STUDENT', 'TEACHER', 'ADMIN'));

conversationRoutes.get('/', async (c) => {
  const user = c.get('user');
  const query = parse(listConversationsSchema, queryObject(c.req.url));
  const conversations = await conversationService.listMine(c.env, user, query.limit);
  return ok(c, conversations);
});

conversationRoutes.post('/', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const payload = parse(createConversationSchema, body);
  const conversation = await conversationService.create(c.env, user, payload.title);
  return created(c, conversation);
});

conversationRoutes.get('/:id', async (c) => {
  const user = c.get('user');
  const { id } = parse(conversationIdSchema, { id: c.req.param('id') });
  const result = await conversationService.getOwnedConversation(c.env, user, id);
  return ok(c, result);
});

conversationRoutes.patch('/:id', async (c) => {
  const user = c.get('user');
  const { id } = parse(conversationIdSchema, { id: c.req.param('id') });
  const payload = parse(renameConversationSchema, await c.req.json().catch(() => ({})));
  const updated = await conversationService.renameConversation(c.env, user, id, payload.title);
  return ok(c, updated);
});

conversationRoutes.delete('/:id', async (c) => {
  const user = c.get('user');
  const { id } = parse(conversationIdSchema, { id: c.req.param('id') });
  await conversationService.deleteConversation(c.env, user, id);
  return ok(c, { ok: true });
});

conversationRoutes.post('/:id/messages', async (c) => {
  const user = c.get('user');
  const { id } = parse(conversationIdSchema, { id: c.req.param('id') });
  const payload = parse(sendMessageSchema, await c.req.json().catch(() => ({})));

  const gate = messageLimiter.check(user.id);
  if (!gate.allowed) throw errors.rateLimited(gate.retryAfterSeconds);

  const requestId = c.get('requestId');
  const result = await sendMessage(
    c.env,
    user,
    id,
    { content: payload.content, source: payload.source, clientMessageId: payload.clientMessageId },
    requestId,
  );

  return ok(
    c,
    {
      userMessage: conversationService.toMessageDto(result.userMessage),
      assistantMessage: conversationService.toMessageDto(result.assistantMessage),
      conversation: result.conversation,
    },
    { ...result.meta },
  );
});
