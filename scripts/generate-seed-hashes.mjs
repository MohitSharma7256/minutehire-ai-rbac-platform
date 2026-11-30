// Generates PBKDF2 hashes for the demo accounts using the same format the
// Worker verifies (pbkdf2$sha256$<iterations>$<b64 salt>$<b64 key>).
// Usage: node scripts/generate-seed-hashes.mjs
import { pbkdf2Sync, randomBytes } from 'node:crypto';

const ITERATIONS = 100_000;
const KEY_LEN = 32;

export function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(password, salt, ITERATIONS, KEY_LEN, 'sha256');
  return `pbkdf2$sha256$${ITERATIONS}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

const accounts = {
  'admin@minutehire.ai': 'Admin@MinuteHire2026',
  'teacher@minutehire.ai': 'Teacher@MinuteHire2026',
  'student@minutehire.ai': 'Student@MinuteHire2026',
  'student2@minutehire.ai': 'Student@MinuteHire2026',
};

const out = {};
for (const [email, password] of Object.entries(accounts)) {
  out[email] = hashPassword(password);
}
console.log(JSON.stringify(out, null, 2));
