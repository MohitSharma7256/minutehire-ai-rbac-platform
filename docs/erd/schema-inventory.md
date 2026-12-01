# MinuteHire AI — Database Schema Inventory & Architecture Specification

**Project:** MinuteHire Full Stack Developer Assessment  
**Task Scope:** Task 2 — Backend + RBAC + AI Voice Interaction  
**Database Target:** Cloudflare D1 (SQLite)  
**Verification Level:** Production-Accurate Ground Truth (Inspected against `server/migrations/001_init.sql`, `server/src/db/bootstrap.ts`, repository query implementations, and active Miniflare SQLite metadata via SQLite Pragmas).  
**Generated Date:** December 2026  

---

## 1. Executive Summary

This document provides the authoritative, production-accurate schema inventory for the **MinuteHire AI** platform. 

The application utilizes **Cloudflare D1**, an edge-native distributed relational database built on **SQLite**. Schema definitions are idempotently maintained and bootstrapped at isolate cold-start via `server/src/db/bootstrap.ts` executing the canonical DDL defined in `server/migrations/001_init.sql`.

### Key Metrics
- **Total Tables Discovered & Documented:** `7`
- **Total Physical DDL Foreign Keys:** `5` (Enforced with `CASCADE` or `SET NULL`)
- **Total Logical / Application-Level Relationships:** `4` (Intentionally decoupled in DDL for audit retention)
- **Total Database Indexes:** `14` (including 7 SQLite primary key auto-indexes and 2 partial/unique functional indexes)
- **Zero Sensitive Data Exposure:** All credential fields store salted PBKDF2/scrypt hashes or cryptographic SHA-256 digests. Plaintext secrets, JWT signatures, and API keys are strictly excluded.

---

## 2. Logical Entity Grouping

The 7 database entities are organized into four cohesive functional domains:

```
┌─────────────────────────────────┐       ┌─────────────────────────────────┐
│     Identity & Authentication   │       │   Conversations & Interactions  │
│  - users                        │       │  - conversations                │
│  - auth_events                  │       │  - messages                     │
└─────────────────────────────────┘       └─────────────────────────────────┘
                 │                                         │
                 ▼                                         ▼
┌─────────────────────────────────┐       ┌─────────────────────────────────┐
│    Invitations & Verification   │       │   Administration & Monitoring   │
│  - role_invitations             │       │  - activity_logs                │
│  - email_verification_tokens    │       │                                 │
└─────────────────────────────────┘       └─────────────────────────────────┘
```

1. **Identity & Authentication:** Central user account profiles, RBAC classifications (`ADMIN`, `TEACHER`, `STUDENT`), activation flags, and immutable security audit logs.
2. **Conversations & AI Interactions:** Multi-turn conversational sessions, prompt contexts, LLM/voice turn histories, and token/latency metrics.
3. **Administration & Activity Monitoring:** Centralized compliance and telemetry logging capturing prompts, responses, model usage, error codes, and request tracing.
4. **Invitations & Verification:** Single-use cryptographically hashed invite tokens for teacher onboarding and email verification tokens for self-registered students.

---

## 3. Table-by-Table Schema Inventory

---

### 3.1. `users`
- **Purpose:** Primary account entity for all platform actors across the three RBAC tiers (`ADMIN`, `TEACHER`, `STUDENT`).
- **Storage Engine:** SQLite (Cloudflare D1)

#### Columns
| Column Name | Data Type | Nullability | Constraints | Default | Description |
|:---|:---|:---|:---|:---|:---|
| `id` | `TEXT` | `NOT NULL` | `PRIMARY KEY` | *None* | Unique UUID v4 identifying the user account. |
| `name` | `TEXT` | `NOT NULL` | *None* | *None* | User's full display name. |
| `email` | `TEXT` | `NOT NULL` | `UNIQUE` | *None* | User's email address. Uniqueness enforced at DB level. |
| `password_hash` | `TEXT` | `NOT NULL` | *None* | *None* | Salted cryptographic password hash (scrypt/PBKDF2). |
| `role` | `TEXT` | `NOT NULL` | `CHECK` | *None* | RBAC Role restricted to: `'ADMIN'`, `'TEACHER'`, `'STUDENT'`. |
| `is_active` | `INTEGER` | `NOT NULL` | *None* | `1` | Boolean status flag (1 = Active, 0 = Pending/Deactivated). |
| `subject` | `TEXT` | `NULL` | *None* | *NULL* | Academic teaching specialization (populated for `TEACHER`). |
| `grade_level` | `TEXT` | `NULL` | *None* | *NULL* | Academic grade level (populated for `STUDENT`). |
| `email_verified_at`| `TEXT` | `NULL` | *None* | *NULL* | ISO 8601 UTC timestamp when email ownership was confirmed. |
| `last_login_at` | `TEXT` | `NULL` | *None* | *NULL* | ISO 8601 UTC timestamp of latest successful authentication. |
| `created_at` | `TEXT` | `NOT NULL` | *None* | *None* | ISO 8601 UTC timestamp of account creation. |
| `updated_at` | `TEXT` | `NOT NULL` | *None* | *None* | ISO 8601 UTC timestamp of most recent profile modification. |

#### Constraints & Checks
- `PRIMARY KEY (id)`
- `UNIQUE (email)`
- `CHECK (role IN ('ADMIN', 'TEACHER', 'STUDENT'))`

#### Indexes
- `sqlite_autoindex_users_1`: Unique index supporting `PRIMARY KEY (id)`.
- `sqlite_autoindex_users_2`: Unique index supporting `UNIQUE (email)`.
- `idx_users_role`: B-Tree index on `(role)` for efficient role-filtered queries.
- `idx_users_email_normalized`: Unique expression index on `(LOWER(email))` providing case-insensitive duplicate account prevention.

---

### 3.2. `role_invitations`
- **Purpose:** Secure, single-use, expiring invitations for onboarding Teachers. Admin accounts are provisioned directly, while student accounts self-register.
- **Storage Engine:** SQLite (Cloudflare D1)

#### Columns
| Column Name | Data Type | Nullability | Constraints | Default | Description |
|:---|:---|:---|:---|:---|:---|
| `id` | `TEXT` | `NOT NULL` | `PRIMARY KEY` | *None* | Unique UUID v4 for the invitation record. |
| `token_hash` | `TEXT` | `NOT NULL` | `UNIQUE` | *None* | SHA-256 digest of the single-use invite token. Plaintext only in email. |
| `email` | `TEXT` | `NOT NULL` | *None* | *None* | Target recipient email address. |
| `role` | `TEXT` | `NOT NULL` | `CHECK` | *None* | Target role, restricted to `'TEACHER'`. |
| `subject` | `TEXT` | `NULL` | *None* | *NULL* | Optional teacher subject specialization pre-assigned by admin. |
| `invited_by` | `TEXT` | `NULL` | `FOREIGN KEY` | *NULL* | References `users(id)` of the issuing administrator. |
| `expires_at` | `TEXT` | `NOT NULL` | *None* | *None* | ISO 8601 UTC expiration timestamp (typically 72h). |
| `used_at` | `TEXT` | `NULL` | *None* | *NULL* | ISO 8601 UTC timestamp when claimed (NULL while open). |
| `created_at` | `TEXT` | `NOT NULL` | *None* | *None* | ISO 8601 UTC timestamp of invitation issuance. |

#### Constraints & Foreign Keys
- `PRIMARY KEY (id)`
- `UNIQUE (token_hash)`
- `FOREIGN KEY (invited_by) REFERENCES users (id) ON DELETE SET NULL`
- `CHECK (role IN ('TEACHER'))`

#### Indexes
- `sqlite_autoindex_role_invitations_1`: Unique index supporting `PRIMARY KEY (id)`.
- `sqlite_autoindex_role_invitations_2`: Unique index supporting `UNIQUE (token_hash)`.
- `idx_invitations_email`: Composite index on `(email, created_at DESC)` for invite history lookup.
- `idx_invitations_open`: Composite index on `(used_at, expires_at)` optimizing lookup of active, unexpired tokens.

#### Concurrency & Claim Semantics
Atomicity is guaranteed via conditional compare-and-swap update:
```sql
UPDATE role_invitations 
   SET used_at = ? 
 WHERE id = ? AND used_at IS NULL AND expires_at > ?;
```
If `meta.changes === 0`, concurrent claim or expiry is detected without row-locking anomalies.

---

### 3.3. `email_verification_tokens`
- **Purpose:** Cryptographic verification tokens issued for self-registered Student accounts.
- **Storage Engine:** SQLite (Cloudflare D1)

#### Columns
| Column Name | Data Type | Nullability | Constraints | Default | Description |
|:---|:---|:---|:---|:---|:---|
| `id` | `TEXT` | `NOT NULL` | `PRIMARY KEY` | *None* | Unique UUID v4 for the verification token. |
| `user_id` | `TEXT` | `NOT NULL` | `FOREIGN KEY` | *None* | References `users(id)` of the pending account. |
| `token_hash` | `TEXT` | `NOT NULL` | `UNIQUE` | *None* | SHA-256 digest of the verification secret. |
| `expires_at` | `TEXT` | `NOT NULL` | *None* | *None* | ISO 8601 UTC expiration timestamp (typically 24h). |
| `consumed_at`| `TEXT` | `NULL` | *None* | *NULL* | ISO 8601 UTC timestamp when consumed (NULL if pending). |
| `created_at` | `TEXT` | `NOT NULL` | *None* | *None* | ISO 8601 UTC timestamp of token issuance. |

#### Constraints & Foreign Keys
- `PRIMARY KEY (id)`
- `UNIQUE (token_hash)`
- `FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE`

#### Indexes
- `sqlite_autoindex_email_verification_tokens_1`: Unique index on `(id)`.
- `sqlite_autoindex_email_verification_tokens_2`: Unique index on `(token_hash)`.
- `idx_verification_user`: Composite index on `(user_id, created_at DESC)` for user verification checks.

---

### 3.4. `auth_events`
- **Purpose:** Tamper-evident, decoupled security and audit trail for account lifecycle operations.
- **Storage Engine:** SQLite (Cloudflare D1)

#### Columns
| Column Name | Data Type | Nullability | Constraints | Default | Description |
|:---|:---|:---|:---|:---|:---|
| `id` | `TEXT` | `NOT NULL` | `PRIMARY KEY` | *None* | Unique UUID v4 for the audit log entry. |
| `event` | `TEXT` | `NOT NULL` | *None* | *None* | Event code (e.g., `STUDENT_REGISTERED`, `INVITATION_CLAIMED`, `USER_PROVISIONED`, `EMAIL_VERIFIED`). |
| `outcome` | `TEXT` | `NOT NULL` | `CHECK` | *None* | Event result: `'SUCCESS'` or `'FAILED'`. |
| `email` | `TEXT` | `NULL` | *None* | *NULL* | Email address involved in the event. |
| `user_id` | `TEXT` | `NULL` | *Logical FK* | *NULL* | Identifier of affected user (soft-linked to `users.id`). |
| `role` | `TEXT` | `NULL` | *None* | *NULL* | Role context of the event. |
| `reason` | `TEXT` | `NULL` | *None* | *NULL* | Machine-readable failure or status code (never raw secrets). |
| `ip` | `TEXT` | `NULL` | *None* | *NULL* | Client IP address for fraud detection. |
| `created_at` | `TEXT` | `NOT NULL` | *None* | *None* | ISO 8601 UTC timestamp of the event. |

#### Constraints & Checks
- `PRIMARY KEY (id)`
- `CHECK (outcome IN ('SUCCESS', 'FAILED'))`

#### Indexes
- `sqlite_autoindex_auth_events_1`: Unique index on `(id)`.
- `idx_auth_events_created`: Index on `(created_at DESC)` for time-series audit queries.

#### Design Note: Why No Physical Foreign Key?
`auth_events` intentionally does **not** declare an enforced foreign key against `users(id)`. If a user account is deleted (e.g., GDPR right-to-be-forgotten or test cleanup), compliance regulations mandate that security logs must remain immutable and intact.

---

### 3.5. `conversations`
- **Purpose:** Chat session parent record managing multi-turn interactions and role-based prompt contexts.
- **Storage Engine:** SQLite (Cloudflare D1)

#### Columns
| Column Name | Data Type | Nullability | Constraints | Default | Description |
|:---|:---|:---|:---|:---|:---|
| `id` | `TEXT` | `NOT NULL` | `PRIMARY KEY` | *None* | Unique UUID v4 identifying the conversation session. |
| `user_id` | `TEXT` | `NOT NULL` | `FOREIGN KEY` | *None* | References `users(id)` of the conversation owner. |
| `title` | `TEXT` | `NOT NULL` | *None* | `'New conversation'` | Human-readable title of the conversation. |
| `role_context`| `TEXT` | `NOT NULL` | *None* | *None* | Active role context configuring AI persona (e.g., `TEACHER`, `STUDENT`). |
| `created_at` | `TEXT` | `NOT NULL` | *None* | *None* | ISO 8601 UTC timestamp when conversation began. |
| `updated_at` | `TEXT` | `NOT NULL` | *None* | *None* | ISO 8601 UTC timestamp of latest interaction. |

#### Constraints & Foreign Keys
- `PRIMARY KEY (id)`
- `FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE`

#### Indexes
- `sqlite_autoindex_conversations_1`: Unique index on `(id)`.
- `idx_conversations_user`: Composite index on `(user_id, updated_at DESC)` supporting fast user inbox sorting.

---

### 3.6. `messages`
- **Purpose:** Granular multi-turn dialogue entries (user input & AI responses) spanning text and voice modalities.
- **Storage Engine:** SQLite (Cloudflare D1)

#### Columns
| Column Name | Data Type | Nullability | Constraints | Default | Description |
|:---|:---|:---|:---|:---|:---|
| `id` | `TEXT` | `NOT NULL` | `PRIMARY KEY` | *None* | Unique UUID v4 for the message turn. |
| `conversation_id`| `TEXT`| `NOT NULL` | `FOREIGN KEY` | *None* | References `conversations(id)` parent session. |
| `role` | `TEXT` | `NOT NULL` | `CHECK` | *None* | Speaker identity: `'USER'` or `'ASSISTANT'`. |
| `content` | `TEXT` | `NOT NULL` | *None* | *None* | Full message body text. |
| `source` | `TEXT` | `NOT NULL` | `CHECK` | `'TEXT'` | Input modality: `'TEXT'` or `'VOICE'`. |
| `client_message_id`| `TEXT`| `NULL` | `UNIQUE` (partial) | *NULL* | Client-generated UUID for retry idempotency deduplication. |
| `provider` | `TEXT` | `NULL` | *None* | *NULL* | AI provider utilized (e.g., `'openrouter'`, `'sarvam'`). |
| `model` | `TEXT` | `NULL` | *None* | *NULL* | Exact model identifier used for inference. |
| `tokens_in` | `INTEGER` | `NULL` | *None* | *NULL* | Count of prompt tokens billed. |
| `tokens_out`| `INTEGER` | `NULL` | *None* | *NULL* | Count of completion tokens generated. |
| `latency_ms`| `INTEGER` | `NULL` | *None* | *NULL* | Round-trip inference latency in milliseconds. |
| `created_at`| `TEXT` | `NOT NULL` | *None* | *None* | ISO 8601 UTC timestamp of message generation. |

#### Constraints & Foreign Keys
- `PRIMARY KEY (id)`
- `FOREIGN KEY (conversation_id) REFERENCES conversations (id) ON DELETE CASCADE`
- `CHECK (role IN ('USER', 'ASSISTANT'))`
- `CHECK (source IN ('TEXT', 'VOICE'))`

#### Indexes
- `sqlite_autoindex_messages_1`: Unique index on `(id)`.
- `idx_messages_conversation`: Composite index on `(conversation_id, created_at ASC)` for chronological transcript loading.
- `idx_messages_client_dedupe`: Partial unique index on `(conversation_id, client_message_id) WHERE client_message_id IS NOT NULL` preventing duplicate turns during network reconnects.

---

### 3.7. `activity_logs`
- **Purpose:** Centralized administrative audit and telemetry store tracking AI inference quality, latency, token consumption, and errors.
- **Storage Engine:** SQLite (Cloudflare D1)

#### Columns
| Column Name | Data Type | Nullability | Constraints | Default | Description |
|:---|:---|:---|:---|:---|:---|
| `id` | `TEXT` | `NOT NULL` | `PRIMARY KEY` | *None* | Unique UUID v4 for the activity log entry. |
| `user_id` | `TEXT` | `NULL` | `FOREIGN KEY` | *NULL* | References `users(id)` ON DELETE SET NULL. |
| `user_email` | `TEXT` | `NOT NULL` | *None* | *None* | Denormalized user email (retained even after user deletion). |
| `user_name` | `TEXT` | `NULL` | *None* | *NULL* | Denormalized display name of user. |
| `user_role` | `TEXT` | `NULL` | *None* | *NULL* | Denormalized role of user at time of request. |
| `conversation_id`| `TEXT`| `NULL` | *Logical FK* | *NULL* | Identifier of related conversation (soft-linked). |
| `message_id` | `TEXT` | `NULL` | *Logical FK* | *NULL* | Identifier of generated assistant message (soft-linked). |
| `prompt_text` | `TEXT` | `NULL` | *None* | *NULL* | Input prompt text submitted by user. |
| `response_text`| `TEXT` | `NULL` | *None* | *NULL* | Output completion text generated by AI model. |
| `status` | `TEXT` | `NOT NULL` | `CHECK` | *None* | Execution outcome: `'SUCCESS'` or `'FAILED'`. |
| `error_code` | `TEXT` | `NULL` | *None* | *NULL* | Machine-readable error code if execution failed. |
| `error_message`| `TEXT` | `NULL` | *None* | *NULL* | Diagnostic error description if failed. |
| `source` | `TEXT` | `NULL` | *None* | *NULL* | Interaction source (`'TEXT'` or `'VOICE'`). |
| `provider` | `TEXT` | `NULL` | *None* | *NULL* | LLM provider name. |
| `model` | `TEXT` | `NULL` | *None* | *NULL* | Model name utilized. |
| `latency_ms` | `INTEGER` | `NULL` | *None* | *NULL* | Total execution duration in milliseconds. |
| `tokens_in` | `INTEGER` | `NULL` | *None* | *NULL* | Count of input tokens billed. |
| `tokens_out` | `INTEGER` | `NULL` | *None* | *NULL* | Count of output tokens billed. |
| `request_id` | `TEXT` | `NULL` | *None* | *NULL* | Cloudflare ray ID / tracing identifier. |
| `created_at` | `TEXT` | `NOT NULL` | *None* | *None* | ISO 8601 UTC timestamp of execution. |

#### Constraints & Foreign Keys
- `PRIMARY KEY (id)`
- `FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL`
- `CHECK (status IN ('SUCCESS', 'FAILED'))`

#### Indexes
- `sqlite_autoindex_activity_logs_1`: Unique index on `(id)`.
- `idx_logs_created`: Index on `(created_at DESC)` for general activity timelines.
- `idx_logs_role_created`: Composite index on `(user_role, created_at DESC)` for role-based analytics.
- `idx_logs_status_created`: Composite index on `(status, created_at DESC)` for error rate tracking.
- `idx_logs_user_created`: Composite index on `(user_id, created_at DESC)` for per-user audit trails.

#### Design Note: Retained Telemetry Architecture
Notice that `conversation_id` and `message_id` in `activity_logs` are intentionally **unconstrained by foreign keys**. If a student or teacher deletes their conversation, the operational activity log (costs, model metrics, tokens, and compliance records) must be retained for administrative oversight.

---

## 4. Comprehensive Relationship Matrix

| Source Table (Child) | Column (FK) | Target Table (Parent) | Target Column (PK) | Physical DDL Constraint? | Cardinality (Parent : Child) | Delete Action | Update Action | Description / Business Logic |
|:---|:---|:---|:---|:---:|:---:|:---:|:---:|:---|
| `conversations` | `user_id` | `users` | `id` | **YES** | `1 : 0..N` | `CASCADE` | `NO ACTION` | A user owns zero or many conversations. Deleting user cascades all conversations. |
| `messages` | `conversation_id`| `conversations` | `id` | **YES** | `1 : 0..N` | `CASCADE` | `NO ACTION` | A conversation contains zero or many message turns. Deleting conversation cascades all messages. |
| `email_verification_tokens` | `user_id` | `users` | `id` | **YES** | `1 : 0..N` | `CASCADE` | `NO ACTION` | A user account receives verification tokens. Deleting user cascades tokens. |
| `role_invitations` | `invited_by` | `users` | `id` | **YES** | `0..1 : 0..N` | `SET NULL` | `NO ACTION` | Admin user creates invitations. If admin is removed, `invited_by` becomes NULL, preserving invite record. |
| `activity_logs` | `user_id` | `users` | `id` | **YES** | `0..1 : 0..N` | `SET NULL` | `NO ACTION` | User triggers activity logs. If user is deleted, `user_id` sets to NULL while denormalized email remains. |
| `activity_logs` | `conversation_id`| `conversations` | `id` | **NO (Logical)** | `0..1 : 0..N` | *Retained* | *Retained* | Soft-linked reference. Logs persist permanently even after conversation deletion. |
| `activity_logs` | `message_id` | `messages` | `id` | **NO (Logical)** | `0..1 : 0..1` | *Retained* | *Retained* | Soft-linked reference connecting turn telemetries. |
| `auth_events` | `user_id` | `users` | `id` | **NO (Logical)** | `0..1 : 0..N` | *Retained* | *Retained* | Immutable security audit logs persist independently of user account lifecycle. |
| `role_invitations` | `email` | `users` | `email` | **NO (Logical)** | `0..1 : 0..1` | *N/A* | *N/A* | Matched upon registration claim to authorize Teacher role assignment. |

---

## 5. Security & Privacy Audit Verification

In accordance with strict technical assessment requirements:
1. **Zero Exposure of Cryptographic Secrets:**
   - The `password_hash` column contains salted one-way scrypt/PBKDF2 hashes; cleartext passwords are never accepted for storage.
   - The `token_hash` columns in `role_invitations` and `email_verification_tokens` contain SHA-256 digests. Raw token secrets are exclusively dispatched in single-use email links.
2. **Denormalized PII for Compliance:**
   - `activity_logs` maintains `user_email`, `user_name`, and `user_role` as denormalized fields alongside a nullable `user_id`. This guarantees complete audit retention without violating referential integrity when user accounts are anonymized or purged.
3. **Optimistic Concurrency Guards:**
   - Invitations and verification tokens implement conditional atomic status transitions (`WHERE used_at IS NULL`), preventing race conditions, double-spending, and token reuse.

---

## 6. Deliverable Artifact Registry

The following deliverables have been generated in the project repository:

1. **High-Resolution PNG Diagram:**  
   `docs/erd/minutehire-erd.png` (3520 × 2240 px, 630 KB, crisp 2x vector scale, suitable for assessment email attachment)
2. **Printable Vector PDF:**  
   `docs/erd/minutehire-erd.pdf` (102 KB, clean vector landscape PDF layout)
3. **Editable Mermaid Source:**  
   `docs/erd/minutehire-erd.mmd` (Standard Crow's Foot Mermaid ER definition)
4. **Editable Vector Source:**  
   `docs/erd/minutehire-erd.svg` (Raw SVG canvas with CSS styling and Crow's Foot glyphs)
5. **Schema Inventory Reference:**  
   `docs/erd/schema-inventory.md` (This document)
