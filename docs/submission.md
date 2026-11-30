# MinuteHire AI — Task 2 Submission

Backend + RBAC + AI voice interaction, built as one deployable application (React SPA + Hono API on Cloudflare Workers, data in Cloudflare D1).

Task 1 (`hirely-clone/`) is untouched and is not part of this submission.

---

## 1. Live URLs

| Artifact | URL |
| --- | --- |
| **Application (frontend + backend, one origin)** | **https://minutehire-ai-tdwf8i.freebuff.site** |
| Swagger / OpenAPI UI | https://minutehire-ai-tdwf8i.freebuff.site/swagger |
| Machine-readable OpenAPI 3.1 spec | https://minutehire-ai-tdwf8i.freebuff.site/api/v1/openapi.json |
| Health check | https://minutehire-ai-tdwf8i.freebuff.site/api/v1/health |
| Preview environment (identical build, separate database) | https://minutehire-ai-tdwf8i-preview.freebuff.site |
| ER diagram | `docs/er-diagram.svg` (vector) and `docs/er-diagram.mmd` (Mermaid source) |

The frontend and backend share one origin, so the session cookie is first-party, CORS is not part of the attack surface, and Swagger "Try it out" works against the deployed API without extra configuration.

---

## 2. Demo credentials

Seeded on first boot with PBKDF2-SHA256 (100 000 iterations, per-user salt). Passwords exist in the database only as hashes.

| Role | Email | Password | Profile |
| --- | --- | --- | --- |
| Admin | `admin@minutehire.ai` | `Admin@MinuteHire2026` | Avery Chen |
| Teacher | `teacher@minutehire.ai` | `Teacher@MinuteHire2026` | Priya Raman — Biology |
| Student | `student@minutehire.ai` | `Student@MinuteHire2026` | Noah Fischer — Grade 10 |
| Student (2nd, isolation check) | `student2@minutehire.ai` | `Student@MinuteHire2026` | Mia Okafor — Grade 9 |

All four were verified against the deployed instance by the integration suite (login, role, and RBAC checks).

**These credentials are supplied here only.** The public login page shows no demo accounts: the quick-fill panel exists in local development builds and is compiled out of every deployed bundle (verified by scanning `dist/web` for the password strings).

---

## 3. Five-minute evaluator walkthrough

1. Open the public homepage: one **Login** button in the navbar (desktop and mobile), no duplicate "Get started". Choose **Create an account** from the hero or footer, or sign in as Student with the credentials in §2 (one login page serves all three roles).
2. **Student sign-up:** on `/signup` enter a name, a fresh email and a 10+ character password with upper case, lower case and a number, then accept the terms. Validation is inline — a mismatched confirmation or a weak password blocks submission, and duplicate emails return a clear error. On success the account is created, the session is established and you land on `/student`; the same email + password signs in again later.
3. Click **Start conversation**, then press the **mic** and speak — or type. The transcript appears in the composer, editable before sending. The reply is a real LLM response and is read aloud (TTS is on by default; toggle it in the header).
4. Send a second message, reload the page: the conversation and its messages are still there (D1).
5. Try `/admin` while signed in as the student → you land on a 403 page, and the API itself returns `403 ROLE_FORBIDDEN`.
6. **Sign out, sign in as Admin.** The dashboard shows real counts derived from the interactions you just created. Open **Activity logs**: filter by role/status/date, search the prompt text, paginate, click a row for the request, response, model, latency and status.
7. **People** (`/admin/people`): issue a teacher invitation (single-use, seven-day link) or provision a teacher/admin login. Copy the invite link, sign out and open it: the address is locked to the invited teacher and the account created is a Teacher.
8. **Sign in as Teacher** → separate workspace with teacher-shaped prompts and its own conversation list.
9. **Sign out and back in as Admin**, then open **AI assistant** in the sidebar: the admin gets a private drafting workspace (`/admin/assistant`) that cannot read the activity log, while **Activity logs** remains the only place conversations are inspected.
10. Open **`/swagger`** (linked in the admin sidebar). Every endpoint, schema and error response; Try it out runs against the live API using your current cookie session.

---

## 4. Voice compatibility (honest scope)

Voice uses the **browser Web Speech API** — no paid voice service and no audio leaves the page for transcription.

| Browser | Speech recognition (mic → text) | Speech synthesis (reply read aloud) |
| --- | --- | --- |
| Chrome / Edge (desktop, Chromium ≥ 25) | Supported | Supported |
| Chrome on Android | Supported | Supported |
| Safari 16+ (macOS/iOS) | Partial — requires a user gesture, may prompt each time | Supported |
| Firefox | **Not supported** (`SpeechRecognition` absent) | Supported |

- The composer detects support at runtime and disables the mic with an explanation instead of failing silently; **typing always works**, so the product is fully usable without voice.
- Recognition requires HTTPS (the deployment is HTTPS; `http://localhost` is also treated as secure).
- TTS strips markdown before speaking, can be stopped mid-sentence, and each assistant message has a **Replay** control.
- The voice layer is isolated in `web/src/hooks/useVoice.ts` behind a small interface, so a server-side STT/TTS provider can replace it without touching the conversation system.
- No waveform is drawn from microphone data: the listening indicator is an honest state animation, not a fake visualisation of measured audio.

---

## 5. What is implemented

- **Auth**: email + password, PBKDF2-SHA256, JWT (HS256) in an `HttpOnly; SameSite=Lax; Secure` cookie, 8-hour expiry, logout clears it. Login rate-limited; role re-read from the database on every request.
- **RBAC**: server-enforced per route and per record. Cross-user conversation access returns `404` (not `403`) so IDs cannot be probed.
- **Conversations**: create, list, rename, delete, ordered history, auto-title from the first prompt, idempotent retries via `clientMessageId`.
- **AI**: provider abstraction (`server/src/ai/provider.ts`) over OpenRouter's OpenAI-compatible API, role-specific system prompts, model fallback chain, 25 s timeout, typed error taxonomy surfaced as friendly messages.
- **Activity logging**: one append-only row per AI attempt — user, role, conversation, request, response, provider, model, latency, tokens, status, error code/message, request id. Failures are logged too, and the user message is never lost.
- **Admin**: analytics (users by role, interactions, success rate, latency, daily series, recent activity) computed with SQL aggregates, plus a filterable/searchable/paginated log table and detail view. Administrators also get their own AI assistant workspace; like every workspace it is scoped to the signed-in user, so it cannot open student or teacher threads.
- **Docs**: OpenAPI 3.1 written by hand to match the routes, rendered with a locally bundled Swagger UI (no CDN).
- **Registration**: public student sign-up at `/signup` (`POST /api/v1/auth/register`). The body schema is strict and role-free, so the service always writes `STUDENT`; a client-supplied `role` is a 400. Passwords use the same PBKDF2-SHA256 hasher as the seeded accounts, emails are normalised and protected by a unique index on `LOWER(email)`, and every attempt writes an `auth_events` row (no passwords or tokens).
- **Teacher invitations**: admins issue a single-use, seven-day invitation (`POST /api/v1/admin/invitations`). Only the SHA-256 digest is stored; the role comes from the invitation row, so invitation sign-up cannot produce an admin. Expiry, reuse and revocation all fail with one generic `INVITATION_INVALID`.
- **Admin provisioning**: `POST /api/v1/admin/users` (admin-only) is the only path that creates an ADMIN. There is no public teacher or admin registration route.
- **Email verification (provider-ready)**: tokens are 256-bit, hashed at rest, single-use, 24-hour, with per-account resend throttling and an enumeration-safe response. No provider is configured here, so sign-up activates immediately, `/auth/verification/resend` returns `503 EMAIL_NOT_CONFIGURED`, and nothing pretends a mail was sent — see §5.1.
- **Tests**: `tests/api.integration.mjs` — 78 checks over HTTP, run against local and deployed targets.

---

### 5.1 Email verification (provider-ready, inactive here)

No transactional email provider is configured in this deployment (the environment has only `JWT_SECRET`, `OPENROUTER_API_KEY`, `APP_ORIGIN` and `ENVIRONMENT`). The flow around that gap is implemented, not simulated:

- **Tokens**: 256-bit random, URL-safe, stored only as a SHA-256 digest, single use (`UPDATE … WHERE consumed_at IS NULL`), 24-hour expiry.
- **Endpoints**: `POST /api/v1/auth/verification/verify` consumes a token; `POST /api/v1/auth/verification/resend` re-issues one with a 60-second minimum interval and 5 sends/hour per account, and answers identically for unknown, verified and freshly-issued addresses.
- **Provider adapter**: `server/src/services/email.service.ts` sends through Resend's HTTP API when `EMAIL_PROVIDER=resend`, `RESEND_API_KEY` and `EMAIL_FROM` are set. Without them, `isEmailConfigured()` is false, sign-up activates the account immediately, and resend returns `503 EMAIL_NOT_CONFIGURED` — the UI never claims an email was sent.
- **When configured**: new accounts are created inactive, login returns `403 EMAIL_NOT_VERIFIED`, and verifying activates the account. Neither seeded accounts nor existing rows are affected by the switch.
- **To enable**: set the three variables as deployment secrets and verify the sending domain with the provider. No code or schema change is required.

## 6. Local development

```bash
npm install
cp .env.example .dev.vars          # then fill JWT_SECRET and OPENROUTER_API_KEY
npm run build                      # worker bundle + SPA
npx wrangler dev --port 8787 --ip 127.0.0.1
```

`wrangler dev` serves the API and the built SPA on the same port. Rebuild and restart it after frontend changes (`--no-live-reload` avoids a Miniflare reload crash when `dist/` is rewritten).

Verification commands:

```bash
npm run typecheck                  # tsc --noEmit
npm test                           # integration suite against http://127.0.0.1:8787
npm test -- https://minutehire-ai-tdwf8i-preview.freebuff.site
npm run er                         # regenerate docs/er-diagram.svg + .mmd
```

The schema is applied idempotently at runtime from `server/migrations/001_init.sql`, and demo accounts are seeded when the `users` table is empty — so no manual migration step is needed on a fresh database.

---

## 7. Known limitations

1. **SQLite (D1) instead of PostgreSQL.** Chosen because the deployment target is Cloudflare Workers and no Postgres instance/credentials were available in this environment. The repository layer is a thin typed boundary (`server/src/db/*.repo.ts`), so moving to Postgres/Prisma means reimplementing those repositories, not the services or routes.
2. **Rate limiting is per isolate** (in-memory fixed window), which is the honest behaviour on Workers without Durable Objects or KV. It stops scripted brute force per instance but is not a global quota.
3. **Free LLM models are variable.** First tokens can take several seconds and a provider may drop a request; the model fallback chain and the failure log path cover this. Nothing is cached or faked. OpenRouter's free tier also allows **50 free-model requests per day** per account: once that quota is spent, every AI call returns `503 AI_RATE_LIMITED`, the failed turn is written to the activity log, and the user message is retained. Quota resets at 00:00 UTC (`X-RateLimit-Reset` from the provider).
4. **Voice recognition availability** is the browser's, not the app's — see §4. Firefox users get text-only.
5. **Activity logs store prompt and response text** because the assessment requires request/response inspection. Passwords, session tokens and API keys are never logged. This is a deliberate audit-trail trade-off for a demo deployment, not a production data-retention policy.
6. **Swagger auth is cookie-based** (same origin). The "Authorize" dialog is not used because the session is an HttpOnly cookie; sign in through the app first.
7. Both environments are published from the same build: **production** (`minutehire-ai-tdwf8i.freebuff.site`, the URL to submit) and **preview** (`…-preview.freebuff.site`). They are separate Workers with separate D1 databases, so each seeds its own demo accounts on first boot and has its own interaction history.
8. **No email provider is configured**, so email verification is implemented but inactive (see §5.1). Sign-up therefore activates new student accounts immediately; nothing claims a verification email was delivered. Turning it on needs three deployment variables (`EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM`) and a deployed sender domain; after that, new accounts stay inactive until the link is opened and login returns `403 EMAIL_NOT_VERIFIED`.
9. **Duplicate-email responses identify an existing account** (`409 EMAIL_IN_USE`). That is deliberate: the sign-up form has to explain duplicates, and the address is the user's own. Where enumeration matters more (resend verification, login), responses are indistinguishable from success.
10. **Expired-invitation coverage is local-only.** Expiry is enforced by `expires_at > now` in the same atomic claim used for reuse; the automated check backdates a row through the local D1 file, so it runs against the local Worker and is reported as skipped on remote targets rather than faked.
11. **Registration rate limiting is per isolate**, like login — 40 attempts per 15 minutes per IP.

---

## 8. Repository map

```
minutehire-ai/
├── server/                 Worker API (Hono)
│   ├── src/
│   │   ├── ai/             provider abstraction + role prompts
│   │   ├── auth/           JWT, PBKDF2, guards, limiter
│   │   ├── db/             D1 client, bootstrap/seed, repositories
│   │   ├── routes/         auth, conversations, admin, system
│   │   ├── services/       auth, conversation, message (AI turn), analytics
│   │   ├── http/           error taxonomy + error handler
│   │   ├── openapi.ts      OpenAPI 3.1 document
│   │   └── index.ts        middleware, mounts, SPA fallback
│   └── migrations/         001_init.sql
├── web/                    React + TypeScript SPA (Vite)
│   └── src/
│       ├── components/     design system, layout shells, charts, toasts
│       ├── features/       auth, chat, admin
│       ├── hooks/          useVoice (STT + TTS)
│       ├── pages/          landing, swagger, forbidden, 404
│       └── providers/      session, react-query
├── tests/                  HTTP integration suite (78 checks)
├── scripts/                worker build, seed hashes, swagger assets, ER diagram
├── docs/                   this file, er-diagram.svg, er-diagram.mmd
└── deploy.preview.json     Sites deployment manifest
```
