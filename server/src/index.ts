import { Hono } from 'hono';
import type { AppBindings } from './types';
import { ensureBootstrapped } from './db/bootstrap';
import { sameOriginGuard } from './auth/guards';
import { AppError } from './http/errors';
import { fail } from './http/respond';
import { authRoutes } from './routes/auth.routes';
import { conversationRoutes } from './routes/conversation.routes';
import { adminRoutes } from './routes/admin.routes';
import { systemRoutes } from './routes/system.routes';

const app = new Hono<AppBindings>();

// Correlation id + baseline security headers on every response.
app.use('*', async (c, next) => {
  const requestId = c.req.header('x-request-id') ?? crypto.randomUUID();
  c.set('requestId', requestId);
  await next();
  c.header('x-request-id', requestId);
  c.header('x-content-type-options', 'nosniff');
  c.header('referrer-policy', 'strict-origin-when-cross-origin');
  c.header('x-frame-options', 'SAMEORIGIN');
  c.header('permissions-policy', 'microphone=(self)');
});

app.use('/api/*', sameOriginGuard);

// Schema + demo accounts are ensured lazily before any API work.
app.use('/api/*', async (c, next) => {
  await ensureBootstrapped(c.env);
  await next();
});

app.route('/api/v1/auth', authRoutes);
app.route('/api/v1/conversations', conversationRoutes);
app.route('/api/v1/admin', adminRoutes);
app.route('/api/v1', systemRoutes);

app.notFound(async (c) => {
  const path = new URL(c.req.url).pathname;
  if (path.startsWith('/api/')) {
    return c.json(
      {
        error: {
          code: 'NOT_FOUND',
          message: 'That API route does not exist.',
          details: [],
          requestId: c.get('requestId') ?? null,
        },
      },
      404,
    );
  }
  // Everything else belongs to the SPA shell.
  try {
    return await c.env.ASSETS.fetch(c.req.raw);
  } catch {
    return c.text('Not found', 404);
  }
});

app.onError((error, c) => {
  if (error instanceof AppError) return fail(c, error);
  console.error('unhandled_error', {
    requestId: c.get('requestId'),
    message: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
  });
  return c.json(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Something went wrong on our side.',
        details: [],
        requestId: c.get('requestId') ?? null,
      },
    },
    500,
  );
});

export default app;
