#!/usr/bin/env node
// Builds the GitHub Pages "we've moved" shell: a redirect stub for every page of the real site.
//   FROM=https://thestephlab.github.io/IGAC/ SITE_URL=https://igac.co.uk/ npm run build:redirect-shell
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from '../src/build.js';
import { redirectShell } from '../src/redirect-shell.js';

const { FROM: from, SITE_URL: to } = process.env;
if (!from || !to) {
  console.error('Set FROM (the old site URL) and SITE_URL (the new one).');
  process.exit(1);
}

const outDir = path.resolve(process.argv[2] ?? 'dist-redirect');
const scratch = await mkdtemp(path.join(tmpdir(), 'igac-shell-'));
let pages;
try {
  const { files } = await build({ outDir: scratch, env: { ...process.env, SITE_URL: from, ANALYTICS: '' } });
  pages = [...files.keys()].filter((name) => name.endsWith('.html'));
} finally {
  await rm(scratch, { recursive: true, force: true });
}

await rm(outDir, { recursive: true, force: true });
const shell = redirectShell({ pages, from, to });
for (const [name, content] of shell) {
  const file = path.join(outDir, name);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content);
}
await writeFile(path.join(outDir, '.nojekyll'), '');
console.log(`Wrote ${shell.size} redirect files to ${outDir} (${from} → ${to})`);
