# MinuteHire AI

Voice-first AI assistant with three role workspaces: students and teachers get voice/chat tutoring and planning, administrators get database-driven analytics, an audited interaction log and their own drafting assistant. Assessment Task 2 (backend + RBAC + AI voice interaction).

- **Stack**: React + TypeScript + Vite SPA · Hono API on Cloudflare Workers · Cloudflare D1 (SQLite) · OpenRouter (OpenAI-compatible) LLM · Web Speech API for voice.
- **Accounts**: public student sign-up (`/signup`), admin-issued teacher invitations, admin-only provisioning. No public teacher or admin registration.
- **Live**: https://minutehire-ai-tdwf8i.freebuff.site · **Swagger**: https://minutehire-ai-tdwf8i.freebuff.site/swagger
- **Preview**: https://minutehire-ai-tdwf8i-preview.freebuff.site
- **Submission details, credentials and evaluation steps**: [`docs/submission.md`](docs/submission.md)
- **ER diagram**: [`docs/er-diagram.svg`](docs/er-diagram.svg) (regenerate with `npm run er`)

## Quick start

```bash
npm install
cp .env.example .dev.vars     # JWT_SECRET + OPENROUTER_API_KEY
npm run build
npx wrangler dev --port 8787 --ip 127.0.0.1
```

The API and the built SPA are served from the same origin. The schema is applied and demo accounts are seeded automatically on first request.

```bash
npm run typecheck                      # TypeScript
node tests/api.integration.mjs         # 78-check HTTP integration suite
node tests/api.integration.mjs <url>   # …or against a deployed environment
```

Students can create their own accounts at `/signup`. Teacher accounts come from a single-use invitation issued by an admin (Admin → **People**), and additional admin accounts are only provisioned by an existing admin. `GET /api/v1/auth/me`, conversations, RBAC and the admin dashboard are unchanged.

Task 1 (`hirely-clone/`, outside this folder) is unrelated pre-existing work and was not modified.
