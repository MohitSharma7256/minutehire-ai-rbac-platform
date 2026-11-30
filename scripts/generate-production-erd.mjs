import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';

const CANVAS_W = 1760;
const CANVAS_H = 1120;
const HEADER_H = 38;
const ROW_H = 20;
const PAD_BOTTOM = 10;

const BADGE_CONFIG = {
  PK: { fill: '#4f46e5', text: '#ffffff', label: 'PK' },
  FK: { fill: '#0891b2', text: '#ffffff', label: 'FK' },
  'FK*': { fill: '#d97706', text: '#ffffff', label: 'FK*' },
  UQ: { fill: '#0d9488', text: '#ffffff', label: 'UQ' },
  CK: { fill: '#7c3aed', text: '#ffffff', label: 'CK' },
};

const TABLES = [
  // COLUMN 1: Identity & Invitations
  {
    id: 'users',
    name: 'users',
    group: 'Identity & Authentication',
    headerColor: '#1e293b',
    headerBg: '#e2e8f0',
    borderColor: '#cbd5e1',
    x: 50,
    y: 110,
    w: 480,
    columns: [
      { name: 'id', type: 'TEXT', badge: 'PK', nullability: 'NOT NULL', note: 'UUID Primary Key' },
      { name: 'name', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'Full Name' },
      { name: 'email', type: 'TEXT', badge: 'UQ', nullability: 'NOT NULL', note: 'Unique Email (case-insensitive index)' },
      { name: 'password_hash', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'Salted Hash (never plaintext)' },
      { name: 'role', type: 'TEXT', badge: 'CK', nullability: 'NOT NULL', note: "CHECK (ADMIN, TEACHER, STUDENT)" },
      { name: 'is_active', type: 'INTEGER', badge: '', nullability: 'NOT NULL', note: 'Default 1 (0 = pending/deactivated)' },
      { name: 'subject', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Teacher specialization' },
      { name: 'grade_level', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Student grade level' },
      { name: 'email_verified_at', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Email verification timestamp' },
      { name: 'last_login_at', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Latest authentication timestamp' },
      { name: 'created_at', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'ISO 8601 UTC' },
      { name: 'updated_at', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'ISO 8601 UTC' },
    ],
  },
  {
    id: 'email_verification_tokens',
    name: 'email_verification_tokens',
    group: 'Invitations & Verification',
    headerColor: '#0f766e',
    headerBg: '#ccfbf1',
    borderColor: '#99f6e4',
    x: 50,
    y: 440,
    w: 480,
    columns: [
      { name: 'id', type: 'TEXT', badge: 'PK', nullability: 'NOT NULL', note: 'UUID Primary Key' },
      { name: 'user_id', type: 'TEXT', badge: 'FK', nullability: 'NOT NULL', note: 'FK -> users(id) ON DELETE CASCADE' },
      { name: 'token_hash', type: 'TEXT', badge: 'UQ', nullability: 'NOT NULL', note: 'SHA-256 digest of verification token' },
      { name: 'expires_at', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'Expiration timestamp' },
      { name: 'consumed_at', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Single-use consumption timestamp' },
      { name: 'created_at', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'ISO 8601 UTC' },
    ],
  },
  {
    id: 'role_invitations',
    name: 'role_invitations',
    group: 'Invitations & Verification',
    headerColor: '#0f766e',
    headerBg: '#ccfbf1',
    borderColor: '#99f6e4',
    x: 50,
    y: 660,
    w: 480,
    columns: [
      { name: 'id', type: 'TEXT', badge: 'PK', nullability: 'NOT NULL', note: 'UUID Primary Key' },
      { name: 'token_hash', type: 'TEXT', badge: 'UQ', nullability: 'NOT NULL', note: 'SHA-256 digest of invite token' },
      { name: 'email', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'Target invitee email' },
      { name: 'role', type: 'TEXT', badge: 'CK', nullability: 'NOT NULL', note: "CHECK (role IN ('TEACHER'))" },
      { name: 'invited_by', type: 'TEXT', badge: 'FK', nullability: 'NULL', note: 'FK -> users(id) ON DELETE SET NULL' },
      { name: 'expires_at', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'Expiration timestamp' },
      { name: 'used_at', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Atomic claim timestamp' },
      { name: 'created_at', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'ISO 8601 UTC' },
    ],
  },

  // COLUMN 2: Conversations, Messages & Auth Audit
  {
    id: 'conversations',
    name: 'conversations',
    group: 'Conversations & AI Interactions',
    headerColor: '#1d4ed8',
    headerBg: '#dbeafe',
    borderColor: '#bfdbfe',
    x: 590,
    y: 110,
    w: 520,
    columns: [
      { name: 'id', type: 'TEXT', badge: 'PK', nullability: 'NOT NULL', note: 'UUID Primary Key' },
      { name: 'user_id', type: 'TEXT', badge: 'FK', nullability: 'NOT NULL', note: 'FK -> users(id) ON DELETE CASCADE' },
      { name: 'title', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: "Default 'New conversation'" },
      { name: 'role_context', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'Role prompt context (TEACHER/STUDENT)' },
      { name: 'created_at', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'ISO 8601 UTC' },
      { name: 'updated_at', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'ISO 8601 UTC' },
    ],
  },
  {
    id: 'messages',
    name: 'messages',
    group: 'Conversations & AI Interactions',
    headerColor: '#1d4ed8',
    headerBg: '#dbeafe',
    borderColor: '#bfdbfe',
    x: 590,
    y: 330,
    w: 520,
    columns: [
      { name: 'id', type: 'TEXT', badge: 'PK', nullability: 'NOT NULL', note: 'UUID Primary Key' },
      { name: 'conversation_id', type: 'TEXT', badge: 'FK', nullability: 'NOT NULL', note: 'FK -> conversations(id) ON DELETE CASCADE' },
      { name: 'role', type: 'TEXT', badge: 'CK', nullability: 'NOT NULL', note: "CHECK (role IN ('USER', 'ASSISTANT'))" },
      { name: 'content', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'Turn payload text' },
      { name: 'source', type: 'TEXT', badge: 'CK', nullability: 'NOT NULL', note: "CHECK (source IN ('TEXT', 'VOICE'))" },
      { name: 'client_message_id', type: 'TEXT', badge: 'UQ', nullability: 'NULL', note: 'Client UUID (partial unique dedupe)' },
      { name: 'provider', type: 'TEXT', badge: '', nullability: 'NULL', note: 'LLM provider (openrouter / sarvam)' },
      { name: 'model', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Model identifier string' },
      { name: 'tokens_in', type: 'INTEGER', badge: '', nullability: 'NULL', note: 'Prompt token count' },
      { name: 'tokens_out', type: 'INTEGER', badge: '', nullability: 'NULL', note: 'Completion token count' },
      { name: 'latency_ms', type: 'INTEGER', badge: '', nullability: 'NULL', note: 'Inference latency in milliseconds' },
      { name: 'created_at', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'ISO 8601 UTC' },
    ],
  },
  {
    id: 'auth_events',
    name: 'auth_events',
    group: 'Identity & Authentication',
    headerColor: '#1e293b',
    headerBg: '#e2e8f0',
    borderColor: '#cbd5e1',
    x: 590,
    y: 660,
    w: 520,
    columns: [
      { name: 'id', type: 'TEXT', badge: 'PK', nullability: 'NOT NULL', note: 'UUID Primary Key' },
      { name: 'event', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'Event code (e.g. STUDENT_REGISTERED)' },
      { name: 'outcome', type: 'TEXT', badge: 'CK', nullability: 'NOT NULL', note: "CHECK (outcome IN ('SUCCESS', 'FAILED'))" },
      { name: 'email', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Target email context' },
      { name: 'user_id', type: 'TEXT', badge: 'FK*', nullability: 'NULL', note: 'Logical FK -> users.id (persists on user purge)' },
      { name: 'role', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Role context' },
      { name: 'reason', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Failure machine code' },
      { name: 'ip', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Client IP address' },
      { name: 'created_at', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'ISO 8601 UTC' },
    ],
  },

  // COLUMN 3: Activity Logs & Architecture Telemetry
  {
    id: 'activity_logs',
    name: 'activity_logs',
    group: 'Administration & Activity Monitoring',
    headerColor: '#b45309',
    headerBg: '#fef3c7',
    borderColor: '#fde68a',
    x: 1180,
    y: 110,
    w: 530,
    columns: [
      { name: 'id', type: 'TEXT', badge: 'PK', nullability: 'NOT NULL', note: 'UUID Primary Key' },
      { name: 'user_id', type: 'TEXT', badge: 'FK', nullability: 'NULL', note: 'FK -> users(id) ON DELETE SET NULL' },
      { name: 'user_email', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'Denormalized email for immutable audit' },
      { name: 'user_name', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Denormalized display name' },
      { name: 'user_role', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Denormalized role' },
      { name: 'conversation_id', type: 'TEXT', badge: 'FK*', nullability: 'NULL', note: 'Logical FK -> conversations.id (retained on delete)' },
      { name: 'message_id', type: 'TEXT', badge: 'FK*', nullability: 'NULL', note: 'Logical FK -> messages.id' },
      { name: 'prompt_text', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Prompt payload' },
      { name: 'response_text', type: 'TEXT', badge: '', nullability: 'NULL', note: 'AI response text' },
      { name: 'status', type: 'TEXT', badge: 'CK', nullability: 'NOT NULL', note: "CHECK (status IN ('SUCCESS', 'FAILED'))" },
      { name: 'error_code', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Machine error code' },
      { name: 'error_message', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Diagnostic error message' },
      { name: 'source', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Input source (TEXT/VOICE)' },
      { name: 'provider', type: 'TEXT', badge: '', nullability: 'NULL', note: 'LLM provider name' },
      { name: 'model', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Model identifier' },
      { name: 'latency_ms', type: 'INTEGER', badge: '', nullability: 'NULL', note: 'Turn latency in milliseconds' },
      { name: 'tokens_in', type: 'INTEGER', badge: '', nullability: 'NULL', note: 'Total input tokens' },
      { name: 'tokens_out', type: 'INTEGER', badge: '', nullability: 'NULL', note: 'Total output tokens' },
      { name: 'request_id', type: 'TEXT', badge: '', nullability: 'NULL', note: 'Cloudflare request UUID' },
      { name: 'created_at', type: 'TEXT', badge: '', nullability: 'NOT NULL', note: 'ISO 8601 UTC' },
    ],
  },
];

const getTableHeight = (t) => HEADER_H + t.columns.length * ROW_H + PAD_BOTTOM;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function renderTable(t) {
  const h = getTableHeight(t);
  const parts = [];

  // Drop shadow & container
  parts.push(`  <g id="table_${t.id}">
    <rect x="${t.x}" y="${t.y}" width="${t.w}" height="${h}" rx="8" fill="#ffffff" stroke="${t.borderColor}" stroke-width="1.5" filter="url(#shadow)" />
    <!-- Header -->
    <path d="M${t.x} ${t.y + HEADER_H} V${t.y + 8} a8 8 0 0 1 8 -8 H${t.x + t.w - 8} a8 8 0 0 1 8 8 V${t.y + HEADER_H} Z" fill="${t.headerBg}" stroke="${t.borderColor}" stroke-width="1.5" />
    <text x="${t.x + 14}" y="${t.y + 24}" font-family="'Inter', system-ui, -apple-system, sans-serif" font-size="14" font-weight="700" fill="${t.headerColor}">${esc(t.name)}</text>
    <rect x="${t.x + t.w - 110}" y="${t.y + 11}" width="96" height="18" rx="4" fill="#ffffff" stroke="${t.borderColor}" />
    <text x="${t.x + t.w - 62}" y="${t.y + 24}" text-anchor="middle" font-family="'Inter', system-ui, sans-serif" font-size="9.5" font-weight="600" fill="#64748b">${t.columns.length} columns</text>`);

  t.columns.forEach((col, idx) => {
    const rowY = t.y + HEADER_H + idx * ROW_H;
    const textY = rowY + 14;
    const bgFill = idx % 2 === 1 ? '#f8fafc' : '#ffffff';

    parts.push(`    <rect x="${t.x + 1}" y="${rowY}" width="${t.w - 2}" height="${ROW_H}" fill="${bgFill}" />`);

    // Column name
    const isPk = col.badge === 'PK';
    const isFk = col.badge === 'FK' || col.badge === 'FK*';
    const nameColor = isPk ? '#1e1b4b' : isFk ? '#083344' : '#1e293b';
    const fontWt = isPk ? '700' : isFk ? '600' : '500';

    parts.push(`    <text x="${t.x + 14}" y="${textY}" font-family="'JetBrains Mono', 'SF Mono', Consolas, monospace" font-size="11" font-weight="${fontWt}" fill="${nameColor}">${esc(col.name)}</text>`);

    // Badge
    if (col.badge && BADGE_CONFIG[col.badge]) {
      const cfg = BADGE_CONFIG[col.badge];
      const badgeW = col.badge.length > 2 ? 26 : 22;
      parts.push(`    <rect x="${t.x + 230}" y="${rowY + 4}" width="${badgeW}" height="13" rx="3" fill="${cfg.fill}" />`);
      parts.push(`    <text x="${t.x + 230 + badgeW / 2}" y="${rowY + 13.5}" text-anchor="middle" font-family="'Inter', system-ui, sans-serif" font-size="8" font-weight="700" fill="${cfg.text}">${cfg.label}</text>`);
    }

    // Nullability
    const nullColor = col.nullability === 'NOT NULL' ? '#475569' : '#94a3b8';
    parts.push(`    <text x="${t.x + 265}" y="${textY}" font-family="'JetBrains Mono', Consolas, monospace" font-size="9" fill="${nullColor}">${col.nullability === 'NOT NULL' ? 'REQ' : 'OPT'}</text>`);

    // Type
    parts.push(`    <text x="${t.x + 300}" y="${textY}" font-family="'JetBrains Mono', Consolas, monospace" font-size="10" font-weight="600" fill="#0284c7">${esc(col.type)}</text>`);

    // Note / Comment
    parts.push(`    <text x="${t.x + t.w - 12}" y="${textY}" text-anchor="end" font-family="'Inter', system-ui, sans-serif" font-size="9" fill="#94a3b8">${esc(col.note)}</text>`);
  });

  parts.push(`  </g>`);
  return parts.join('\n');
}

// Crow's foot connector helper
function renderCrowsFoot(x, y, dir = 'right') {
  // dir: 'right', 'left', 'up', 'down'
  const sign = dir === 'right' ? 1 : dir === 'left' ? -1 : 1;
  if (dir === 'right' || dir === 'left') {
    return `<path d="M${x} ${y} L${x - sign * 14} ${y - 8} M${x} ${y} L${x - sign * 14} ${y + 8} M${x} ${y} L${x - sign * 14} ${y}" stroke="#0284c7" stroke-width="1.8" fill="none" />
            <circle cx="${x - sign * 19}" cy="${y}" r="3.5" fill="#ffffff" stroke="#0284c7" stroke-width="1.6" />`;
  }
  return '';
}

function renderOneAndOnlyOne(x, y, dir = 'left') {
  const sign = dir === 'left' ? 1 : -1;
  return `<line x1="${x + sign * 6}" y1="${y - 8}" x2="${x + sign * 6}" y2="${y + 8}" stroke="#475569" stroke-width="2" />
          <line x1="${x + sign * 12}" y1="${y - 8}" x2="${x + sign * 12}" y2="${y + 8}" stroke="#475569" stroke-width="2" />`;
}

function renderZeroOrOne(x, y, dir = 'left') {
  const sign = dir === 'left' ? 1 : -1;
  return `<line x1="${x + sign * 6}" y1="${y - 8}" x2="${x + sign * 6}" y2="${y + 8}" stroke="#475569" stroke-width="2" />
          <circle cx="${x + sign * 14}" cy="${y}" r="3.5" fill="#ffffff" stroke="#475569" stroke-width="1.6" />`;
}

function buildSvg() {
  const usersT = TABLES[0];
  const verifT = TABLES[1];
  const inviteT = TABLES[2];
  const convT = TABLES[3];
  const msgT = TABLES[4];
  const authT = TABLES[5];
  const logsT = TABLES[6];

  // Specific connection anchor points:
  // 1. users -> conversations (Physical FK, CASCADE)
  // users right side at row 'id' (y=110+38+10 = 158)
  // conv left side at row 'user_id' (y=110+38+30 = 178)
  const usersConvY1 = 158;
  const usersConvY2 = 178;

  // 2. conversations -> messages (Physical FK, CASCADE)
  // conv bottom at x=850 (y=268)
  // msg top at x=850 (y=330)
  const convMsgX = 750;
  const convMsgY1 = 268;
  const convMsgY2 = 330;

  // 3. users -> email_verification_tokens (Physical FK, CASCADE)
  const userVerifX = 220;
  const userVerifY1 = 405;
  const userVerifY2 = 440;

  // 4. users -> role_invitations (Physical FK, SET NULL)
  // users right side loop down to role_invitations
  const userInviteX1 = 530;
  const userInviteY1 = 175;
  const userInviteY2 = 755; // row 'invited_by'

  // 5. users -> activity_logs (Physical FK, SET NULL)
  // users right side over to activity_logs row 'user_id'
  const userLogY1 = 195;
  const userLogY2 = 178; // activity_logs row user_id

  // 6. conversations -> activity_logs (Logical FK)
  // conv right side (x=1110) to activity_logs row conversation_id (y=110+38+5*20+10 = 258)
  const convLogY1 = 200;
  const convLogY2 = 258;

  // 7. messages -> activity_logs (Logical FK)
  // msg right side (x=1110) to activity_logs row message_id (y=110+38+6*20+10 = 278)
  const msgLogY1 = 410;
  const msgLogY2 = 278;

  // 8. users -> auth_events (Logical FK)
  // users to auth_events row user_id
  const userAuthY1 = 220;
  const userAuthY2 = 760;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_W}" height="${CANVAS_H}" viewBox="0 0 ${CANVAS_W} ${CANVAS_H}" font-family="'Inter', system-ui, -apple-system, sans-serif">
  <defs>
    <filter id="shadow" x="-3%" y="-2%" width="106%" height="106%" filterUnits="userSpaceOnUse">
      <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#0f172a" flood-opacity="0.06" />
    </filter>
    <linearGradient id="headerGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#1e293b" />
      <stop offset="100%" stop-color="#0f172a" />
    </linearGradient>
  </defs>

  <!-- Clean Canvas Background -->
  <rect width="${CANVAS_W}" height="${CANVAS_H}" fill="#f8fafc" />

  <!-- Grid Pattern -->
  <g opacity="0.35">
    ${Array.from({ length: 44 }, (_, i) => `<line x1="${i * 40}" y1="0" x2="${i * 40}" y2="${CANVAS_H}" stroke="#e2e8f0" stroke-width="0.8" />`).join('\n')}
    ${Array.from({ length: 28 }, (_, i) => `<line x1="0" y1="${i * 40}" x2="${CANVAS_W}" y2="${i * 40}" stroke="#e2e8f0" stroke-width="0.8" />`).join('\n')}
  </g>

  <!-- Top Title Banner -->
  <g transform="translate(50, 32)">
    <rect x="0" y="0" width="${CANVAS_W - 100}" height="56" rx="8" fill="url(#headerGrad)" />
    <text x="24" y="27" font-size="17" font-weight="800" fill="#ffffff" letter-spacing="-0.3">MinuteHire AI — Production Entity Relationship Diagram (ERD)</text>
    <text x="24" y="45" font-size="11.5" fill="#94a3b8">Cloudflare D1 (SQLite) · Schema: server/migrations/001_init.sql · Standard Crow's Foot Notation · 7 Application Tables</text>

    <!-- Header Badges -->
    <g transform="translate(${CANVAS_W - 540}, 16)">
      <rect x="0" y="0" width="84" height="24" rx="4" fill="#334155" />
      <text x="42" y="16" text-anchor="middle" font-size="10.5" font-weight="700" fill="#38bdf8">7 TABLES</text>

      <rect x="94" y="0" width="112" height="24" rx="4" fill="#334155" />
      <text x="150" y="16" text-anchor="middle" font-size="10.5" font-weight="700" fill="#34d399">5 ENFORCED FKs</text>

      <rect x="216" y="0" width="102" height="24" rx="4" fill="#334155" />
      <text x="267" y="16" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fbbf24">4 LOGICAL FKs</text>

      <rect x="328" y="0" width="96" height="24" rx="4" fill="#4f46e5" />
      <text x="376" y="16" text-anchor="middle" font-size="10.5" font-weight="700" fill="#ffffff">VERIFIED</text>
    </g>
  </g>

  <!-- ==================== RELATIONSHIPS ==================== -->

  <!-- 1. users (1) -> (0..N) conversations [CASCADE] -->
  <g id="rel_users_conversations">
    <path d="M${usersT.x + usersT.w} ${usersConvY1} H${convT.x - 20} V${usersConvY2} H${convT.x}" fill="none" stroke="#0284c7" stroke-width="2" />
    ${renderOneAndOnlyOne(usersT.x + usersT.w, usersConvY1, 'left')}
    ${renderCrowsFoot(convT.x, usersConvY2, 'right')}
    <rect x="${usersT.x + usersT.w + 10}" y="${usersConvY1 - 12}" width="38" height="15" rx="3" fill="#e0f2fe" stroke="#38bdf8" />
    <text x="${usersT.x + usersT.w + 29}" y="${usersConvY1 - 1}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#0369a1">CASCADE</text>
  </g>

  <!-- 2. conversations (1) -> (0..N) messages [CASCADE] -->
  <g id="rel_conversations_messages">
    <path d="M${convMsgX} ${convMsgY1} V${convMsgY2}" fill="none" stroke="#0284c7" stroke-width="2" />
    <!-- one marker top -->
    <line x1="${convMsgX - 8}" y1="${convMsgY1 + 8}" x2="${convMsgX + 8}" y2="${convMsgY1 + 8}" stroke="#475569" stroke-width="2" />
    <line x1="${convMsgX - 8}" y1="${convMsgY1 + 14}" x2="${convMsgX + 8}" y2="${convMsgY1 + 14}" stroke="#475569" stroke-width="2" />
    <!-- crows foot bottom -->
    <path d="M${convMsgX} ${convMsgY2} L${convMsgX - 8} ${convMsgY2 - 14} M${convMsgX} ${convMsgY2} L${convMsgX + 8} ${convMsgY2 - 14} M${convMsgX} ${convMsgY2} L${convMsgX} ${convMsgY2 - 14}" stroke="#0284c7" stroke-width="1.8" fill="none" />
    <circle cx="${convMsgX}" cy="${convMsgY2 - 19}" r="3.5" fill="#ffffff" stroke="#0284c7" stroke-width="1.6" />
    <rect x="${convMsgX + 12}" y="${(convMsgY1 + convMsgY2) / 2 - 8}" width="78" height="15" rx="3" fill="#e0f2fe" stroke="#38bdf8" />
    <text x="${convMsgX + 51}" y="${(convMsgY1 + convMsgY2) / 2 + 3}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#0369a1">1:N (CASCADE)</text>
  </g>

  <!-- 3. users (1) -> (0..N) email_verification_tokens [CASCADE] -->
  <g id="rel_users_verification">
    <path d="M${userVerifX} ${userVerifY1} V${userVerifY2}" fill="none" stroke="#0284c7" stroke-width="2" />
    <line x1="${userVerifX - 8}" y1="${userVerifY1 + 8}" x2="${userVerifX + 8}" y2="${userVerifY1 + 8}" stroke="#475569" stroke-width="2" />
    <line x1="${userVerifX - 8}" y1="${userVerifY1 + 14}" x2="${userVerifX + 8}" y2="${userVerifY1 + 14}" stroke="#475569" stroke-width="2" />
    <path d="M${userVerifX} ${userVerifY2} L${userVerifX - 8} ${userVerifY2 - 14} M${userVerifX} ${userVerifY2} L${userVerifX + 8} ${userVerifY2 - 14} M${userVerifX} ${userVerifY2} L${userVerifX} ${userVerifY2 - 14}" stroke="#0284c7" stroke-width="1.8" fill="none" />
    <circle cx="${userVerifX}" cy="${userVerifY2 - 19}" r="3.5" fill="#ffffff" stroke="#0284c7" stroke-width="1.6" />
    <rect x="${userVerifX + 12}" y="${(userVerifY1 + userVerifY2) / 2 - 8}" width="78" height="15" rx="3" fill="#e0f2fe" stroke="#38bdf8" />
    <text x="${userVerifX + 51}" y="${(userVerifY1 + userVerifY2) / 2 + 3}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#0369a1">1:N (CASCADE)</text>
  </g>

  <!-- 4. users (0..1) -> (0..N) role_invitations [SET NULL] -->
  <g id="rel_users_invitations">
    <path d="M${usersT.x + 350} ${userVerifY1} V${inviteT.y - 12} M${usersT.x + 350} ${inviteT.y - 12} V${inviteT.y}" fill="none" stroke="#0284c7" stroke-width="1.8" stroke-dasharray="none" />
    ${renderZeroOrOne(usersT.x + 350, userVerifY1, 'down')}
    <path d="M${usersT.x + 350} ${inviteT.y} L${usersT.x + 342} ${inviteT.y - 14} M${usersT.x + 350} ${inviteT.y} L${usersT.x + 358} ${inviteT.y - 14} M${usersT.x + 350} ${inviteT.y} L${usersT.x + 350} ${inviteT.y - 14}" stroke="#0284c7" stroke-width="1.8" fill="none" />
    <circle cx="${usersT.x + 350}" cy="${inviteT.y - 19}" r="3.5" fill="#ffffff" stroke="#0284c7" stroke-width="1.6" />
    <rect x="${usersT.x + 362}" y="638" width="82" height="15" rx="3" fill="#fef3c7" stroke="#f59e0b" />
    <text x="${usersT.x + 403}" y="649" text-anchor="middle" font-size="8.5" font-weight="700" fill="#b45309">SET NULL (FK)</text>
  </g>

  <!-- 5. users (0..1) -> (0..N) activity_logs [SET NULL] -->
  <g id="rel_users_logs">
    <path d="M${usersT.x + usersT.w} ${userLogY1} H1145 V${userLogY2} H${logsT.x}" fill="none" stroke="#0284c7" stroke-width="1.8" />
    ${renderZeroOrOne(usersT.x + usersT.w, userLogY1, 'left')}
    ${renderCrowsFoot(logsT.x, userLogY2, 'right')}
    <rect x="1115" y="${userLogY2 - 18}" width="60" height="14" rx="3" fill="#fef3c7" stroke="#f59e0b" />
    <text x="1145" y="${userLogY2 - 7}" text-anchor="middle" font-size="8" font-weight="700" fill="#b45309">SET NULL</text>
  </g>

  <!-- 6. conversations (0..1) -> (0..N) activity_logs [LOGICAL FK] -->
  <g id="rel_conv_logs">
    <path d="M${convT.x + convT.w} ${convLogY1} H1155 V${convLogY2} H${logsT.x}" fill="none" stroke="#d97706" stroke-width="1.6" stroke-dasharray="4 3" />
    ${renderZeroOrOne(convT.x + convT.w, convLogY1, 'left')}
    ${renderCrowsFoot(logsT.x, convLogY2, 'right')}
    <rect x="1115" y="${convLogY2 - 18}" width="60" height="14" rx="3" fill="#fffbeb" stroke="#f59e0b" />
    <text x="1145" y="${convLogY2 - 7}" text-anchor="middle" font-size="8" font-weight="700" fill="#d97706">LOGICAL</text>
  </g>

  <!-- 7. messages (0..1) -> (0..1) activity_logs [LOGICAL FK] -->
  <g id="rel_msg_logs">
    <path d="M${msgT.x + msgT.w} ${msgLogY1} H1165 V${msgLogY2} H${logsT.x}" fill="none" stroke="#d97706" stroke-width="1.6" stroke-dasharray="4 3" />
    ${renderZeroOrOne(msgT.x + msgT.w, msgLogY1, 'left')}
    ${renderCrowsFoot(logsT.x, msgLogY2, 'right')}
    <rect x="1115" y="${msgLogY2 - 18}" width="60" height="14" rx="3" fill="#fffbeb" stroke="#f59e0b" />
    <text x="1145" y="${msgLogY2 - 7}" text-anchor="middle" font-size="8" font-weight="700" fill="#d97706">LOGICAL</text>
  </g>

  <!-- 8. users (0..1) -> (0..N) auth_events [LOGICAL AUDIT] -->
  <g id="rel_users_auth">
    <path d="M${usersT.x + 470} ${userVerifY1} V${userAuthY2} H${authT.x}" fill="none" stroke="#d97706" stroke-width="1.6" stroke-dasharray="4 3" />
    ${renderZeroOrOne(usersT.x + 470, userVerifY1, 'down')}
    ${renderCrowsFoot(authT.x, userAuthY2, 'right')}
    <rect x="${authT.x - 52}" y="${userAuthY2 - 18}" width="48" height="14" rx="3" fill="#fffbeb" stroke="#f59e0b" />
    <text x="${authT.x - 28}" y="${userAuthY2 - 7}" text-anchor="middle" font-size="8" font-weight="700" fill="#d97706">AUDIT</text>
  </g>

  <!-- ==================== TABLES ==================== -->
  ${TABLES.map(renderTable).join('\n')}

  <!-- ==================== BOTTOM ARCHITECTURE & LEGEND PANEL ==================== -->
  <g transform="translate(50, 930)">
    <rect x="0" y="0" width="${CANVAS_W - 100}" height="150" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5" filter="url(#shadow)" />
    
    <!-- Legend Header -->
    <text x="24" y="26" font-size="12.5" font-weight="700" fill="#0f172a">SCHEMA SPECIFICATION &amp; CARDINALITY LEGEND</text>

    <!-- Key Badges Legend -->
    <g transform="translate(24, 42)">
      <rect x="0" y="0" width="22" height="13" rx="3" fill="#4f46e5" />
      <text x="11" y="9.5" text-anchor="middle" font-size="8" font-weight="700" fill="#ffffff">PK</text>
      <text x="30" y="10" font-size="10.5" font-weight="600" fill="#334155">Primary Key</text>

      <rect x="130" y="0" width="22" height="13" rx="3" fill="#0891b2" />
      <text x="141" y="9.5" text-anchor="middle" font-size="8" font-weight="700" fill="#ffffff">FK</text>
      <text x="160" y="10" font-size="10.5" font-weight="600" fill="#334155">Enforced DDL Foreign Key</text>

      <rect x="330" y="0" width="26" height="13" rx="3" fill="#d97706" />
      <text x="343" y="9.5" text-anchor="middle" font-size="8" font-weight="700" fill="#ffffff">FK*</text>
      <text x="364" y="10" font-size="10.5" font-weight="600" fill="#334155">Logical / Application Reference</text>

      <rect x="560" y="0" width="22" height="13" rx="3" fill="#0d9488" />
      <text x="571" y="9.5" text-anchor="middle" font-size="8" font-weight="700" fill="#ffffff">UQ</text>
      <text x="590" y="10" font-size="10.5" font-weight="600" fill="#334155">Unique Constraint / Index</text>

      <rect x="760" y="0" width="22" height="13" rx="3" fill="#7c3aed" />
      <text x="771" y="9.5" text-anchor="middle" font-size="8" font-weight="700" fill="#ffffff">CK</text>
      <text x="790" y="10" font-size="10.5" font-weight="600" fill="#334155">Check Constraint</text>
    </g>

    <!-- Connector Lines Legend -->
    <g transform="translate(24, 76)">
      <line x1="0" y1="10" x2="35" y2="10" stroke="#0284c7" stroke-width="2" />
      <text x="45" y="13" font-size="10.5" font-weight="600" fill="#334155">Solid Line: Enforced SQLite DDL Constraint (ON DELETE CASCADE / SET NULL)</text>

      <line x1="560" y1="10" x2="595" y2="10" stroke="#d97706" stroke-width="1.8" stroke-dasharray="4 3" />
      <text x="605" y="13" font-size="10.5" font-weight="600" fill="#334155">Dashed Line: Application-Level / Logical Relationship (Retained on Purge)</text>
    </g>

    <!-- Structural Integrity Notes -->
    <g transform="translate(24, 110)">
      <text x="0" y="12" font-size="10" fill="#64748b">• <tspan font-weight="700" fill="#0f172a">Zero Secret Exposure:</tspan> Sensitive fields (passwords/tokens) store salted cryptographic SHA-256 digests or scrypt hashes only; plaintext secrets are never stored.</text>
      <text x="0" y="27" font-size="10" fill="#64748b">• <tspan font-weight="700" fill="#0f172a">Telemetry Preservation:</tspan> activity_logs retains user_email, prompt, and response even when user or conversation is removed, ensuring audit compliance.</text>
      <text x="940" y="12" font-size="10" fill="#64748b">• <tspan font-weight="700" fill="#0f172a">Concurrency Safety:</tspan> Single-use tokens (invitations &amp; verification) use atomic conditional updates ('used_at IS NULL').</text>
      <text x="940" y="27" font-size="10" fill="#64748b">• <tspan font-weight="700" fill="#0f172a">Deduplication:</tspan> Client message retry idempotency guaranteed by partial unique index 'idx_messages_client_dedupe'.</text>
    </g>
  </g>
</svg>`;
}

function main() {
  mkdirSync('docs/erd', { recursive: true });

  const svgContent = buildSvg();
  const svgPath = 'docs/erd/minutehire-erd.svg';
  writeFileSync(svgPath, svgContent);
  console.log('✓ Wrote ' + svgPath);

  // Python rendering with cairosvg
  const pyScript = `
import cairosvg

svg_path = 'docs/erd/minutehire-erd.svg'
png_path = 'docs/erd/minutehire-erd.png'
pdf_path = 'docs/erd/minutehire-erd.pdf'

print('Rendering high-res PNG (scale=2.0)...')
cairosvg.svg2png(url=svg_path, write_to=png_path, scale=2.0)
print('✓ Rendered ' + png_path)

print('Rendering vector PDF...')
cairosvg.svg2pdf(url=svg_path, write_to=pdf_path)
print('✓ Rendered ' + pdf_path)
`;
  writeFileSync('scripts/render-cairo.py', pyScript);
  execSync('python scripts/render-cairo.py', { stdio: 'inherit' });
  console.log('✓ All visual deliverables generated successfully.');
}

main();
