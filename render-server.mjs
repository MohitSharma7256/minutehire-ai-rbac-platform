/**
 * render-server.mjs
 * Node.js entry point for Render.com deployment.
 *
 * Shims the Cloudflare D1 (SQLite) and ASSETS bindings so the same Hono app
 * that runs on Cloudflare Workers can run on Node 22+ without modification.
 *
 * Key design decisions:
 *  - `node:sqlite` (Node 22 built-in) wraps in a D1-compatible async API.
 *  - Static files in dist/web/ are served with an ASSETS shim (SPA fallback).
 *  - Self-ping every 10 min keeps the Render free-tier service from sleeping.
 *  - All secrets come from process.env — never hardcoded.
 */

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync } from 'node:fs';
import { serve } from '@hono/node-server';

// ─── Path helpers ─────────────────────────────────────────────────────────────
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const WEB_DIR = resolve(__dirname, 'dist/web');
const DATA_DIR = resolve(__dirname, 'data');
const DB_PATH = join(DATA_DIR, 'db.sqlite');

// Ensure data directory exists for SQLite file.
if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });

// ─── D1 SQLite Shim ───────────────────────────────────────────────────────────
// Wraps node:sqlite DatabaseSync in the same async interface Cloudflare D1 uses.

const sqliteDb = new DatabaseSync(DB_PATH);

// Enable WAL mode for better concurrent read performance.
sqliteDb.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');

function makeStatement(query, boundValues = []) {
  return {
    bind(...values) {
      return makeStatement(query, values.map((v) => (v === undefined ? null : v)));
    },
    async first() {
      try {
        const stmt = sqliteDb.prepare(query);
        const rows = stmt.all(...boundValues);
        return rows[0] ?? null;
      } catch (err) {
        throw new Error(`D1 first() failed: ${err.message}\nQuery: ${query}`);
      }
    },
    async all() {
      try {
        const stmt = sqliteDb.prepare(query);
        const results = stmt.all(...boundValues);
        return { results, success: true, meta: {} };
      } catch (err) {
        throw new Error(`D1 all() failed: ${err.message}\nQuery: ${query}`);
      }
    },
    async run() {
      try {
        const stmt = sqliteDb.prepare(query);
        const info = stmt.run(...boundValues);
        return {
          success: true,
          meta: {
            changes: Number(info.changes ?? 0),
            last_row_id: Number(info.lastInsertRowid ?? 0),
            duration: 0,
          },
        };
      } catch (err) {
        throw new Error(`D1 run() failed: ${err.message}\nQuery: ${query}`);
      }
    },
  };
}

const DB = {
  prepare(query) {
    return makeStatement(query);
  },
  async batch(statements) {
    // Execute each statement sequentially — D1 batch semantics.
    const results = [];
    for (const stmt of statements) {
      results.push(await stmt.run());
    }
    return results;
  },
  async exec(query) {
    const start = Date.now();
    sqliteDb.exec(query);
    return { count: 1, duration: Date.now() - start };
  },
};

// ─── MIME types (minimal) ─────────────────────────────────────────────────────
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.mjs':  'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.woff': 'font/woff',
  '.woff2':'font/woff2',
  '.ttf':  'font/ttf',
  '.txt':  'text/plain',
  '.webmanifest': 'application/manifest+json',
};

// ─── ASSETS Shim ──────────────────────────────────────────────────────────────
// Mimics c.env.ASSETS.fetch(request) — serves dist/web/ with SPA fallback.

const ASSETS = {
  async fetch(request) {
    const url = new URL(request.url);
    let pathname = decodeURIComponent(url.pathname);

    // Strip leading slash and resolve to dist/web.
    const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\//, '');
    const filePath = join(WEB_DIR, relativePath);

    // Safety: prevent path traversal outside WEB_DIR.
    if (!filePath.startsWith(WEB_DIR)) {
      return new Response('Forbidden', { status: 403 });
    }

    try {
      const stats = await stat(filePath);
      if (stats.isFile()) {
        const body = await readFile(filePath);
        const ext = extname(filePath).toLowerCase();
        const contentType = MIME[ext] ?? 'application/octet-stream';

        const headers = {
          'content-type': contentType,
          'cache-control': ext === '.html'
            ? 'no-cache, no-store, must-revalidate'
            : 'public, max-age=31536000, immutable',
        };
        return new Response(body, { status: 200, headers });
      }
    } catch {
      // File not found — fall through to SPA shell.
    }

    // SPA fallback: serve index.html for all unknown paths.
    try {
      const indexPath = join(WEB_DIR, 'index.html');
      const body = await readFile(indexPath);
      return new Response(body, {
        status: 200,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-cache, no-store, must-revalidate',
        },
      });
    } catch {
      return new Response('Not Found', { status: 404 });
    }
  },
};

// ─── Build Hono environment (process.env → Cloudflare Env shape) ──────────────
const env = {
  DB,
  ASSETS,
  JWT_SECRET:          process.env.JWT_SECRET ?? '',
  OPENROUTER_API_KEY:  process.env.OPENROUTER_API_KEY,
  SARVAM_API_KEY:      process.env.SARVAM_API_KEY,
  AI_PROVIDER:         process.env.AI_PROVIDER,
  AI_MODEL:            process.env.AI_MODEL,
  AI_FALLBACK_MODELS:  process.env.AI_FALLBACK_MODELS,
  SARVAM_MODEL:        process.env.SARVAM_MODEL,
  APP_ORIGIN:          process.env.APP_ORIGIN,
  ENVIRONMENT:         process.env.ENVIRONMENT ?? 'production',
  EMAIL_PROVIDER:      process.env.EMAIL_PROVIDER,
  RESEND_API_KEY:      process.env.RESEND_API_KEY,
  EMAIL_FROM:          process.env.EMAIL_FROM,
};

if (!env.JWT_SECRET) {
  console.error('[render-server] FATAL: JWT_SECRET is not set. Set it in Render environment variables.');
  process.exit(1);
}

// ─── Import the compiled Hono worker (ESM bundle built by esbuild) ─────────────
// The bundle is a Cloudflare Worker format: `export default app`.
// @hono/node-server wraps it transparently for Node.js HTTP.
const { default: app } = await import('./dist-worker/index.js');

// Patch the app so every request gets the Node.js env bindings injected.
// @hono/node-server calls app.fetch(request, env, ctx) — the second arg is the env.
// We override it here by wrapping the fetch call.
const PORT = parseInt(process.env.PORT ?? '10000', 10);

// ─── Start server ─────────────────────────────────────────────────────────────
const server = serve({
  fetch: (req) => app.fetch(req, env, { waitUntil: () => {}, passThroughOnException: () => {} }),
  port: PORT,
  hostname: '0.0.0.0',
}, (info) => {
  console.log(`[render-server] MinuteHire AI listening on http://0.0.0.0:${info.port}`);
  console.log(`[render-server] Environment: ${env.ENVIRONMENT}`);
  console.log(`[render-server] APP_ORIGIN: ${env.APP_ORIGIN ?? '(not set)'}`);
  console.log(`[render-server] DB: ${DB_PATH}`);
  startKeepAlive();
});

// ─── Keep-Alive Self-Ping ─────────────────────────────────────────────────────
// Render free tier sleeps after 15 min of no traffic.
// Ping our own /api/v1/health every 10 minutes to stay awake.

function startKeepAlive() {
  const renderUrl = process.env.RENDER_EXTERNAL_URL;
  if (!renderUrl) {
    console.log('[keep-alive] RENDER_EXTERNAL_URL not set — keep-alive disabled (dev mode).');
    return;
  }

  const healthUrl = `${renderUrl}/api/v1/health`;
  console.log(`[keep-alive] Self-ping every 10 min → ${healthUrl}`);

  setInterval(async () => {
    try {
      const res = await fetch(healthUrl, { signal: AbortSignal.timeout(10_000) });
      console.log(`[keep-alive] ping ${res.status} ${new Date().toISOString()}`);
    } catch (err) {
      console.warn(`[keep-alive] ping failed: ${err.message}`);
    }
  }, 10 * 60 * 1000);
}

// ─── Graceful shutdown ────────────────────────────────────────────────────────
process.on('SIGTERM', () => {
  console.log('[render-server] SIGTERM received — shutting down.');
  server.close(() => {
    sqliteDb.close();
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  sqliteDb.close();
  process.exit(0);
});
