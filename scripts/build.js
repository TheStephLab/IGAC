import path from 'node:path';
import { build } from '../src/build.js';
import { PRODUCTION_SITE_URL } from '../src/config.js';

// Usage: node scripts/build.js [outDir] [--production]
const args = process.argv.slice(2);
const production = args.includes('--production');
const started = performance.now();
const outDir = path.resolve(args.find((arg) => !arg.startsWith('--')) ?? 'dist');
const env = production
  ? { ...process.env, SITE_URL: process.env.SITE_URL || PRODUCTION_SITE_URL, ANALYTICS: process.env.ANALYTICS ?? '1' }
  : process.env;
const { config, files } = await build({ outDir, env });

const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
const sizes = [...files].map(([name, content]) => [name, Buffer.byteLength(content)]);
const pages = sizes.filter(([name]) => name.endsWith('.html'));
const largest = Math.max(...pages.map(([, size]) => size));

console.log(`Built ${files.size} files (${pages.length} pages) for ${config.siteUrl}${config.analytics ? ' with analytics' : ''} → ${outDir}`);
console.log(`Total ${kb(sizes.reduce((sum, [, size]) => sum + size, 0))}; largest page ${kb(largest)} uncompressed`);
console.log(`Done in ${Math.round(performance.now() - started)} ms`);
