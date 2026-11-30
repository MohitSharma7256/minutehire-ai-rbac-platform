import { Hono } from 'hono';
import type { AppBindings } from '../types';
import { buildOpenApiDocument } from '../openapi';
import { errors } from '../http/errors';

export const systemRoutes = new Hono<AppBindings>();

systemRoutes.get('/health', async (c) => {
  const startedAt = Date.now();
  try {
    await c.env.DB.prepare('SELECT 1 AS ok').first<{ ok: number }>();
  } catch {
    throw errors.serviceUnavailable();
  }
  return c.json({
    data: {
      status: 'ok',
      database: 'up',
      version: '1.0.0',
      environment: c.env.ENVIRONMENT ?? 'development',
      latencyMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
    },
  });
});

systemRoutes.get('/openapi.json', (c) => {
  const document = buildOpenApiDocument(new URL(c.req.url).origin);
  return c.json(document, 200, { 'Cache-Control': 'public, max-age=300' });
});
