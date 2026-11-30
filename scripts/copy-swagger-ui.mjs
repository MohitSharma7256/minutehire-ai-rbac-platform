import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const source = 'node_modules/swagger-ui-dist';
const target = 'web/public/swagger-ui';

if (!existsSync(source)) {
  console.error('swagger-ui-dist is not installed; run npm install first.');
  process.exit(1);
}

mkdirSync(target, { recursive: true });

// Only the files the page actually loads (keeps the asset bundle small).
for (const file of readdirSync(source)) {
  if (file === 'swagger-ui.css' || file === 'swagger-ui-bundle.js' || file.startsWith('favicon')) {
    cpSync(join(source, file), join(target, file));
    console.log(`copied ${file}`);
  }
}
console.log(`Swagger UI assets ready in ${target}`);
