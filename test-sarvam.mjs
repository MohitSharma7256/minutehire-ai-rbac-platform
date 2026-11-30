import { SarvamAIClient } from "sarvamai";

// Auto-load project env: prefer .dev.vars (Cloudflare/Wrangler standard), fallback to .env
if (!process.env.SARVAM_API_KEY && typeof process.loadEnvFile === "function") {
  for (const envFile of [".dev.vars", ".env"]) {
    try {
      process.loadEnvFile(envFile);
      if (process.env.SARVAM_API_KEY) break;
    } catch {}
  }
}

const apiKey = process.env.SARVAM_API_KEY;

if (!apiKey) {
  console.error("Error: SARVAM_API_KEY not found in process.env, .dev.vars, or .env.");
  process.exit(1);
}

const client = new SarvamAIClient({
  apiSubscriptionKey: apiKey,
});

async function main() {
  const response = await client.chat.completions({
    model: "sarvam-105b-conversations",
    messages: [
      {
        role: "user",
        content: "Say hello in one short sentence.",
      },
    ],
  });

  const reply = response.choices?.[0]?.message?.content;
  console.log(reply);
}

main().catch((error) => {
  console.error("Sarvam API Error:", error?.message || error);
  process.exit(1);
});
