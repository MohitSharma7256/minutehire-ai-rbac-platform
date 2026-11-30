/**
 * Minimal Sarvam AI smoke test (chat / Token Factory).
 * Usage: node --env-file=.env scripts/sarvam-smoke.mjs "your question"
 * Key comes from SARVAM_API_KEY only — never hardcoded or printed.
 */
const key = process.env.SARVAM_API_KEY;
if (!key) {
  console.error('SARVAM_API_KEY is not set. Put it in .env and run with --env-file=.env');
  process.exit(1);
}

const prompt = process.argv.slice(2).join(' ') || 'Reply in one short sentence: what does an AI teaching assistant do?';

const res = await fetch('https://api.sarvam.ai/v1/chat/completions', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'api-subscription-key': key,
  },
  body: JSON.stringify({
    model: 'sarvam-105b',
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.6,
  }),
});

const text = await res.text();
console.log('HTTP', res.status);
if (!res.ok) {
  console.error(text.slice(0, 800));
  process.exit(1);
}

const data = JSON.parse(text);
console.log('model:', data.model ?? 'sarvam-105b');
console.log('usage:', JSON.stringify(data.usage ?? {}));
console.log('answer:', data.choices?.[0]?.message?.content?.trim() ?? '(empty)');
