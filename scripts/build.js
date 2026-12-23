import path from 'node:path';
import { build } from '../src/build.js';

const started = performance.now();
const outDir = path.resolve(process.argv[2] ?? 'dist');
const { config, files } = await build({ outDir });

const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
const sizes = [...files].map(([name, content]) => [name, Buffer.byteLength(content)]);
const pages = sizes.filter(([name]) => name.endsWith('.html'));
const largest = Math.max(...pages.map(([, size]) => size));

console.log(`Built ${files.size} files (${pages.length} pages) for ${config.siteUrl} → ${outDir}`);
console.log(`Total ${kb(sizes.reduce((sum, [, size]) => sum + size, 0))}; largest page ${kb(largest)} uncompressed`);
console.log(`Done in ${Math.round(performance.now() - started)} ms`);
