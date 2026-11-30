import { mkdirSync, writeFileSync } from 'node:fs';

/**
 * Generates docs/er-diagram.svg and docs/er-diagram.mmd from the column list
 * below. The list mirrors server/migrations/001_init.sql — keep them in sync.
 */

const TABLES = [
  {
    name: 'users',
    x: 40,
    y: 70,
    w: 280,
    columns: [
      ['id', 'TEXT', 'PK'],
      ['name', 'TEXT', ''],
      ['email', 'TEXT', 'UQ'],
      ['password_hash', 'TEXT', ''],
      ['role', 'TEXT', 'CK'],
      ['is_active', 'INTEGER', ''],
      ['subject', 'TEXT', ''],
      ['grade_level', 'TEXT', ''],
      ['last_login_at', 'TEXT', ''],
      ['created_at', 'TEXT', ''],
      ['updated_at', 'TEXT', ''],
    ],
  },
  {
    name: 'conversations',
    x: 356,
    y: 70,
    w: 272,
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
    x: 664,
    y: 70,
    w: 320,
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
    name: 'activity_logs',
    x: 356,
    y: 372,
    w: 420,
    columns: [
      ['id', 'TEXT', 'PK'],
      ['user_id', 'TEXT', 'FK'],
      ['user_email', 'TEXT', ''],
      ['user_name', 'TEXT', ''],
      ['user_role', 'TEXT', ''],
      ['conversation_id', 'TEXT', 'FK*'],
      ['message_id', 'TEXT', ''],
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
  'FK*': { fill: '#0e7490', text: '#ffffff' },
  CK: { fill: '#b45309', text: '#ffffff' },
  UQ: { fill: '#0f766e', text: '#ffffff' },
};

const height = (table) => HEADER_H + table.columns.length * ROW_H + PAD_BOTTOM;

const esc = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const CANVAS_W = 1040;
const CANVAS_H = 830;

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
      parts.push(
        `<rect x="${table.x + 1}" y="${top}" width="${table.w - 2}" height="${ROW_H}" fill="#fafafb" />`,
      );
    }
    parts.push(
      `<text x="${table.x + 12}" y="${baseline}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="10.5" fill="#1f2430">${esc(name)}</text>`,
    );
    if (badge) {
      const style = BADGE_STYLE[badge] ?? BADGE_STYLE.CK;
      parts.push(
        `<rect x="${table.x + table.w - 96}" y="${top + 3}" width="${badge.length > 2 ? 26 : 20}" height="11" rx="3" fill="${style.fill}" />`,
        `<text x="${table.x + table.w - 96 + (badge.length > 2 ? 13 : 10)}" y="${top + 11}" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="7.5" font-weight="700" fill="${style.text}">${esc(badge)}</text>`,
      );
    }
    parts.push(
      `<text x="${table.x + table.w - 12}" y="${baseline}" text-anchor="end" font-family="ui-monospace, SFMono-Regular, monospace" font-size="9" fill="#8b909c">${esc(type)}</text>`,
    );
  });

  parts.push('</g>');
  return parts.join('\n');
}

const users = TABLES[0];
const conversations = TABLES[1];
const messages = TABLES[2];
const logs = TABLES[3];

const convY = conversations.y + 80;
const msgY = messages.y + 80;
const logY = logs.y + 60;
const userBottom = users.y + height(users);
const convBottom = conversations.y + height(conversations);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_W}" height="${CANVAS_H}" viewBox="0 0 ${CANVAS_W} ${CANVAS_H}" font-family="ui-sans-serif, system-ui, sans-serif">
  <rect width="${CANVAS_W}" height="${CANVAS_H}" fill="#fbfbfc" />
  <text x="40" y="38" font-size="17" font-weight="600" fill="#111114">MinuteHire AI — entity relationship diagram</text>
  <text x="40" y="55" font-size="11" fill="#6b7280">Cloudflare D1 (SQLite) · schema in server/migrations/001_init.sql · FK* = retained reference without an enforced constraint, so logs survive conversation deletion</text>

  <!-- users 1 : N conversations -->
  <path d="M${users.x + users.w} ${convY - 12} H${conversations.x - 18} V${convY} H${conversations.x}" fill="none" stroke="#9aa0ad" stroke-width="1.4" />
  <text x="${users.x + users.w + 4}" y="${convY - 16}" font-size="10" fill="#6b7280">1</text>
  <text x="${conversations.x - 14}" y="${convY - 4}" font-size="10" fill="#6b7280">N</text>

  <!-- conversations 1 : N messages -->
  <path d="M${conversations.x + conversations.w} ${msgY - 12} H${messages.x - 18} V${msgY} H${messages.x}" fill="none" stroke="#9aa0ad" stroke-width="1.4" />
  <text x="${conversations.x + conversations.w + 4}" y="${msgY - 16}" font-size="10" fill="#6b7280">1</text>
  <text x="${messages.x - 14}" y="${msgY - 4}" font-size="10" fill="#6b7280">N</text>

  <!-- users 1 : N activity_logs -->
  <path d="M${users.x + 60} ${userBottom} V${logY} H${logs.x}" fill="none" stroke="#9aa0ad" stroke-width="1.4" />
  <text x="${users.x + 66}" y="${userBottom + 14}" font-size="10" fill="#6b7280">1</text>
  <text x="${logs.x - 14}" y="${logY - 4}" font-size="10" fill="#6b7280">N</text>

  <!-- conversations 1 : N activity_logs (logical reference) -->
  <path d="M${conversations.x + 140} ${convBottom} V${logs.y - 14}" fill="none" stroke="#9aa0ad" stroke-width="1.4" stroke-dasharray="4 3" />
  <text x="${conversations.x + 146}" y="${convBottom + 14}" font-size="10" fill="#6b7280">1</text>
  <text x="${conversations.x + 146}" y="${logs.y - 18}" font-size="10" fill="#6b7280">N</text>

${TABLES.map(renderTable).join('\n')}

  <g font-size="10" fill="#6b7280">
    <rect x="700" y="${CANVAS_H - 46}" width="20" height="11" rx="3" fill="#4f46e5" />
    <text x="724" y="${CANVAS_H - 37}" fill="#111114">primary key</text>
    <rect x="800" y="${CANVAS_H - 46}" width="20" height="11" rx="3" fill="#0e7490" />
    <text x="824" y="${CANVAS_H - 37}" fill="#111114">foreign key</text>
    <rect x="900" y="${CANVAS_H - 46}" width="20" height="11" rx="3" fill="#b45309" />
    <text x="924" y="${CANVAS_H - 37}" fill="#111114">check</text>
  </g>
</svg>
`;

const mermaid = `erDiagram
    USERS ||--o{ CONVERSATIONS : "owns"
    USERS ||--o{ ACTIVITY_LOGS : "generates"
    CONVERSATIONS ||--o{ MESSAGES : "contains"
    CONVERSATIONS ||--o{ ACTIVITY_LOGS : "records (logical)"

    USERS {
        TEXT id PK
        TEXT name
        TEXT email UK
        TEXT password_hash
        TEXT role
        INTEGER is_active
        TEXT subject
        TEXT grade_level
        TEXT last_login_at
        TEXT created_at
        TEXT updated_at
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
        TEXT client_message_id
        TEXT provider
        TEXT model
        INTEGER tokens_in
        INTEGER tokens_out
        INTEGER latency_ms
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
