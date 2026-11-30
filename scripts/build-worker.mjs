import { build } from 'esbuild';

// esbuild overwrites the entry bundle atomically enough for wrangler's watcher;
// deleting the directory first would break a running dev server on a failed build.
await build({
  entryPoints: ['server/src/index.ts'],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  outfile: 'dist-worker/index.js',
  minify: true,
  sourcemap: false,
  legalComments: 'none',
  conditions: ['workerd', 'worker', 'browser', 'import'],
  mainFields: ['module', 'main'],
  loader: { '.sql': 'text' },
  logLevel: 'info',
});
