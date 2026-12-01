import { mkdirSync, writeFileSync } from 'node:fs';

/**
 * Generates docs/er-diagram.svg and docs/er-diagram.mmd from the column list
 * below. The list mirrors server/migrations/001_init.sql — keep them in sync.
 */

const TABLES = [
  {
    name: 'users',
    x: 40,
    y: 80,
    w: 290,
    columns: [
      ['id', 'TEXT', 'PK'],
      ['name', 'TEXT', ''],
      ['email', 'TEXT', 'UQ'],
      ['password_hash', 'TEXT', ''],
      ['role', 'TEXT', 'CK'],
      ['is_active', 'INTEGER', ''],
      ['subject', 'TEXT', ''],
      ['grade_level', 'TEXT', ''],
      ['email_verified_at', 'TEXT', ''],
      ['last_login_at', 'TEXT', ''],
      ['created_at', 'TEXT', ''],
      ['updated_at', 'TEXT', ''],
    ],
  },
  {
    name: 'email_verification_tokens',
    x: 40,
    y: 360,
    w: 290,
    columns: [
      ['id', 'TEXT', 'PK'],
      ['user_id', 'TEXT', 'FK'],
      ['token_hash', 'TEXT', 'UQ'],
      ['expires_at', 'TEXT', ''],
      ['consumed_at', 'TEXT', ''],
      ['created_at', 'TEXT', ''],
    ],
  },
  {
    name: 'role_invitations',
    x: 40,
    y: 540,
    w: 290,
    columns: [
      ['id', 'TEXT', 'PK'],
      ['token_hash', 'TEXT', 'UQ'],
      ['email', 'TEXT', ''],
      ['role', 'TEXT', 'CK'],
      ['subject', 'TEXT', ''],
      ['invited_by', 'TEXT', 'FK'],
      ['expires_at', 'TEXT', ''],
      ['used_at', 'TEXT', ''],
      ['created_at', 'TEXT', ''],
    ],
  },
  {
    name: 'conversations',
    x: 380,
    y: 80,
    w: 290,
    columns: [
      ['id', 'TEXT', 'PK'],
      ['user_id', 'TEXT', 'FK'],
      ['title', 'TEXT', ''],
      ['role_context', 'TEXT', ''],
      ['created_at', 'TEXT', ''],
      ['updated_at', 'TEXT', ''],
    ],
  },
  {
    name: 'messages',
    x: 380,
    y: 260,
    w: 310,
    columns: [
      ['id', 'TEXT', 'PK'],
      ['conversation_id', 'TEXT', 'FK'],
      ['role', 'TEXT', 'CK'],
      ['content', 'TEXT', ''],
      ['source', 'TEXT', 'CK'],
      ['client_message_id', 'TEXT', 'UQ'],
      ['provider', 'TEXT', ''],
      ['model', 'TEXT', ''],
      ['tokens_in', 'INTEGER', ''],
      ['tokens_out', 'INTEGER', ''],
      ['latency_ms', 'INTEGER', ''],
      ['created_at', 'TEXT', ''],
    ],
  },
  {
    name: 'auth_events',
    x: 380,
    y: 540,
    w: 290,
    columns: [
      ['id', 'TEXT', 'PK'],
      ['event', 'TEXT', ''],
      ['outcome', 'TEXT', 'CK'],
      ['email', 'TEXT', ''],
      ['user_id', 'TEXT', 'FK*'],
      ['role', 'TEXT', ''],
      ['reason', 'TEXT', ''],
      ['ip', 'TEXT', ''],
      ['created_at', 'TEXT', ''],
    ],
  },
  {
    name: 'activity_logs',
    x: 740,
    y: 80,
    w: 360,
    columns: [
      ['id', 'TEXT', 'PK'],
      ['user_id', 'TEXT', 'FK'],
      ['user_email', 'TEXT', ''],
      ['user_name', 'TEXT', ''],
      ['user_role', 'TEXT', ''],
      ['conversation_id', 'TEXT', 'FK*'],
      ['message_id', 'TEXT', 'FK*'],
      ['prompt_text', 'TEXT', ''],
      ['response_text', 'TEXT', ''],
      ['status', 'TEXT', 'CK'],
      ['error_code', 'TEXT', ''],
      ['error_message', 'TEXT', ''],
      ['source', 'TEXT', ''],
      ['provider', 'TEXT', ''],
      ['model', 'TEXT', ''],
      ['latency_ms', 'INTEGER', ''],
      ['tokens_in', 'INTEGER', ''],
      ['tokens_out', 'INTEGER', ''],
      ['request_id', 'TEXT', ''],
      ['created_at', 'TEXT', ''],
    ],
  },
];

const HEADER_H = 36;
const ROW_H = 17;
const PAD_BOTTOM = 8;
const BADGE_STYLE = {
  PK: { fill: '#4f46e5', text: '#ffffff' },
  FK: { fill: '#0e7490', text: '#ffffff' },
  'FK*': { fill: '#d97706', text: '#ffffff' },
  CK: { fill: '#b45309', text: '#ffffff' },
  UQ: { fill: '#0f766e', text: '#ffffff' },
};

const height = (table) => HEADER_H + table.columns.length * ROW_H + PAD_BOTTOM;
const esc = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const CANVAS_W = 1140;
const CANVAS_H = 800;

function renderTable(table) {
  const h = height(table);
  const parts = [];
  parts.push(`<g>
  <rect x="${table.x}" y="${table.y}" width="${table.w}" height="${h}" rx="10" fill="#ffffff" stroke="#d6d9e0" />
  <path d="M${table.x} ${table.y + HEADER_H} V${table.y + 10} a10 10 0 0 1 10 -10 H${table.x + table.w - 10} a10 10 0 0 1 10 10 V${table.y + HEADER_H} Z" fill="#f3f4f7" stroke="#d6d9e0" />
  <text x="${table.x + 12}" y="${table.y + 23}" font-family="ui-sans-serif, system-ui, sans-serif" font-size="13" font-weight="600" fill="#111114">${esc(table.name)}</text>
  <text x="${table.x + table.w - 12}" y="${table.y + 23}" text-anchor="end" font-family="ui-monospace, SFMono-Regular, monospace" font-size="9" fill="#8b909c">${table.columns.length} columns</text>`);

  table.columns.forEach(([name, type, badge], index) => {
    const top = table.y + HEADER_H + index * ROW_H;
    const baseline = top + 12;
    if (index % 2 === 1) {
      parts.push(`<rect x="${table.x + 1}" y="${top}" width="${table.w - 2}" height="${ROW_H}" fill="#fafafb" />`);
    }
    parts.push(`<text x="${table.x + 12}" y="${baseline}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="10.5" fill="#1f2430">${esc(name)}</text>`);
    if (badge) {
      const style = BADGE_STYLE[badge] ?? BADGE_STYLE.CK;
      parts.push(
        `<rect x="${table.x + table.w - 96}" y="${top + 3}" width="${badge.length > 2 ? 26 : 20}" height="11" rx="3" fill="${style.fill}" />`,
        `<text x="${table.x + table.w - 96 + (badge.length > 2 ? 13 : 10)}" y="${top + 11}" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="7.5" font-weight="700" fill="${style.text}">${esc(badge)}</text>`,
      );
    }
    parts.push(`<text x="${table.x + table.w - 12}" y="${baseline}" text-anchor="end" font-family="ui-monospace, SFMono-Regular, monospace" font-size="9" fill="#8b909c">${esc(type)}</text>`);
  });

  parts.push('</g>');
  return parts.join('\n');
}

const users = TABLES[0];
const verif = TABLES[1];
const invites = TABLES[2];
const conversations = TABLES[3];
const messages = TABLES[4];
const authEvents = TABLES[5];
const logs = TABLES[6];

const usersBottom = users.y + height(users);
const convBottom = conversations.y + height(conversations);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_W}" height="${CANVAS_H}" viewBox="0 0 ${CANVAS_W} ${CANVAS_H}" font-family="ui-sans-serif, system-ui, sans-serif">
  <rect width="${CANVAS_W}" height="${CANVAS_H}" fill="#fbfbfc" />
  <text x="40" y="38" font-size="17" font-weight="600" fill="#111114">MinuteHire AI — entity relationship diagram (7 tables)</text>
  <text x="40" y="55" font-size="11" fill="#6b7280">Cloudflare D1 (SQLite) · schema in server/migrations/001_init.sql · FK* = logical reference retained on delete</text>

  <!-- users 1 : N conversations -->
  <path d="M${users.x + users.w} ${users.y + 52} H${conversations.x - 18} V${conversations.y + 62} H${conversations.x}" fill="none" stroke="#9aa0ad" stroke-width="1.4" />
  <!-- users 1 : N email_verification_tokens -->
  <path d="M${users.x + 120} ${usersBottom} V${verif.y}" fill="none" stroke="#9aa0ad" stroke-width="1.4" />
  <!-- users 0..1 : N role_invitations -->
  <path d="M${users.x + 220} ${usersBottom} V${invites.y}" fill="none" stroke="#9aa0ad" stroke-width="1.4" />
  <!-- conversations 1 : N messages -->
  <path d="M${conversations.x + 140} ${convBottom} V${messages.y}" fill="none" stroke="#9aa0ad" stroke-width="1.4" />
  <!-- users 0..1 : N activity_logs -->
  <path d="M${users.x + users.w} ${users.y + 82} H710 V${logs.y + 62} H${logs.x}" fill="none" stroke="#9aa0ad" stroke-width="1.4" />
  <!-- conversations 0..1 : N activity_logs (logical) -->
  <path d="M${conversations.x + conversations.w} ${conversations.y + 52} H720 V${logs.y + 130} H${logs.x}" fill="none" stroke="#d97706" stroke-width="1.4" stroke-dasharray="4 3" />
  <!-- messages 0..1 : N activity_logs (logical) -->
  <path d="M${messages.x + messages.w} ${messages.y + 52} H730 V${logs.y + 147} H${logs.x}" fill="none" stroke="#d97706" stroke-width="1.4" stroke-dasharray="4 3" />
  <!-- users 0..1 : N auth_events (logical) -->
  <path d="M${users.x + 260} ${usersBottom} V${authEvents.y + 114} H${authEvents.x}" fill="none" stroke="#d97706" stroke-width="1.4" stroke-dasharray="4 3" />

${TABLES.map(renderTable).join('\n')}

  <g font-size="10" fill="#6b7280">
    <rect x="740" y="${CANVAS_H - 46}" width="20" height="11" rx="3" fill="#4f46e5" />
    <text x="764" y="${CANVAS_H - 37}" fill="#111114">primary key</text>
    <rect x="840" y="${CANVAS_H - 46}" width="20" height="11" rx="3" fill="#0e7490" />
    <text x="864" y="${CANVAS_H - 37}" fill="#111114">foreign key</text>
    <rect x="940" y="${CANVAS_H - 46}" width="26" height="11" rx="3" fill="#d97706" />
    <text x="970" y="${CANVAS_H - 37}" fill="#111114">logical FK</text>
    <rect x="1036" y="${CANVAS_H - 46}" width="20" height="11" rx="3" fill="#b45309" />
    <text x="1060" y="${CANVAS_H - 37}" fill="#111114">check</text>
  </g>
</svg>
`;

const mermaid = `erDiagram
    USERS ||--o{ CONVERSATIONS : "owns"
    CONVERSATIONS ||--o{ MESSAGES : "contains"
    USERS ||--o{ EMAIL_VERIFICATION_TOKENS : "verifies"
    USERS |o--o{ ROLE_INVITATIONS : "invites"
    USERS |o--o{ ACTIVITY_LOGS : "generates"
    CONVERSATIONS |o--o{ ACTIVITY_LOGS : "records (logical)"
    MESSAGES |o--o{ ACTIVITY_LOGS : "triggers (logical)"
    USERS |o--o{ AUTH_EVENTS : "audits (logical)"

    USERS {
        TEXT id PK
        TEXT name
        TEXT email UK
        TEXT password_hash
        TEXT role
        INTEGER is_active
        TEXT subject
        TEXT grade_level
        TEXT email_verified_at
        TEXT last_login_at
        TEXT created_at
        TEXT updated_at
    }

    EMAIL_VERIFICATION_TOKENS {
        TEXT id PK
        TEXT user_id FK
        TEXT token_hash UK
        TEXT expires_at
        TEXT consumed_at
        TEXT created_at
    }

    ROLE_INVITATIONS {
        TEXT id PK
        TEXT token_hash UK
        TEXT email
        TEXT role
        TEXT subject
        TEXT invited_by FK
        TEXT expires_at
        TEXT used_at
        TEXT created_at
    }

    CONVERSATIONS {
        TEXT id PK
        TEXT user_id FK
        TEXT title
        TEXT role_context
        TEXT created_at
        TEXT updated_at
    }

    MESSAGES {
        TEXT id PK
        TEXT conversation_id FK
        TEXT role
        TEXT content
        TEXT source
        TEXT client_message_id UK
        TEXT provider
        TEXT model
        INTEGER tokens_in
        INTEGER tokens_out
        INTEGER latency_ms
        TEXT created_at
    }

    AUTH_EVENTS {
        TEXT id PK
        TEXT event
        TEXT outcome
        TEXT email
        TEXT user_id
        TEXT role
        TEXT reason
        TEXT ip
        TEXT created_at
    }

    ACTIVITY_LOGS {
        TEXT id PK
        TEXT user_id FK
        TEXT user_email
        TEXT user_name
        TEXT user_role
        TEXT conversation_id
        TEXT message_id
        TEXT prompt_text
        TEXT response_text
        TEXT status
        TEXT error_code
        TEXT error_message
        TEXT source
        TEXT provider
        TEXT model
        INTEGER latency_ms
        INTEGER tokens_in
        INTEGER tokens_out
        TEXT request_id
        TEXT created_at
    }
`;

mkdirSync('docs', { recursive: true });
writeFileSync('docs/er-diagram.svg', svg);
writeFileSync('docs/er-diagram.mmd', mermaid);
console.log('wrote docs/er-diagram.svg and docs/er-diagram.mmd');
