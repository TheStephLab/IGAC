#!/usr/bin/env node
// Prints a private click/ROI report from the D1 analytics database.
// Uses your own `wrangler login` session (or CLOUDFLARE_API_TOKEN), so the
// numbers never pass through public CI logs.
//
//   npm run stats                                  last 30 days
//   npm run stats -- --days 7 --conversion 0.05   tweak the window and assumed conversion rate
//   npm run stats -- --value monzo=5 --value airbnb=20   value offers with no £ amount in the headline
//   npm run stats -- --local                       read the local `wrangler dev` database instead
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { summarise, formatReport } from '../src/lib/analytics.js';
import { referrals } from '../src/referrals.js';

const fail = (message) => {
  console.error(`stats: ${message}`);
  process.exit(1);
};

const { values: args } = parseArgs({
  options: {
    days: { type: 'string', default: '30' },
    conversion: { type: 'string', default: '0.1' },
    value: { type: 'string', multiple: true, default: [] },
    local: { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
  },
});

const days = Number(args.days);
if (!Number.isInteger(days) || days < 1 || days > 3650) fail('--days must be a whole number between 1 and 3650');
const conversion = Number(args.conversion);
if (!(conversion >= 0 && conversion <= 1)) fail('--conversion must be between 0 and 1, e.g. 0.1 for 10%');

const slugs = new Set(referrals.map((r) => r.slug));
const values = {};
for (const pair of args.value) {
  const match = /^([a-z0-9-]+)=(\d+(?:\.\d+)?)$/.exec(pair);
  if (!match) fail(`--value expects slug=amount, got "${pair}"`);
  if (!slugs.has(match[1])) fail(`unknown offer "${match[1]}"`);
  values[match[1]] = Number(match[2]);
}

const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
const sql =
  'SELECT event, slug, page, ref, country, device, SUM(n) AS n FROM daily ' +
  `WHERE day >= '${since}' GROUP BY event, slug, page, ref, country, device`;

const wranglerPkg = createRequire(import.meta.url).resolve('wrangler/package.json');
const wrangler = path.join(path.dirname(wranglerPkg), 'bin', 'wrangler.js');
let output;
try {
  output = execFileSync(
    process.execPath,
    [wrangler, 'd1', 'execute', 'igac-analytics', args.local ? '--local' : '--remote', '--json', '--command', sql],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 64 * 1024 * 1024 },
  );
} catch (error) {
  fail(`wrangler d1 execute failed (are you logged in? try \`npx wrangler login\`): ${error.message}`);
}

let rows;
try {
  rows = JSON.parse(output)[0]?.results ?? [];
} catch {
  fail(`unexpected wrangler output:\n${output}`);
}

const summary = summarise(rows, referrals, { conversion, values });
console.log(args.json ? JSON.stringify(summary, null, 2) : formatReport(summary, { days, conversion }));
