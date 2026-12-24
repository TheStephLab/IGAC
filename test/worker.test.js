import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import worker from '../src/worker.js';
import { DASHBOARD_CSS } from '../src/lib/dashboard.js';

const ORIGIN = 'https://igac.co.uk';
const TEAM = 'igac.cloudflareaccess.com';
const AUD = 'stats-aud';
const ALG = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148';
const json64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

let keys;
let realFetch;
before(async () => {
  keys = await crypto.subtle.generateKey({ ...ALG, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', keys.publicKey);
  realFetch = globalThis.fetch;
  globalThis.fetch = async (url) =>
    String(url) === `https://${TEAM}/cdn-cgi/access/certs` ? Response.json({ keys: [{ ...jwk, kid: 'k1' }] }) : new Response(null, { status: 404 });
});
after(() => {
  globalThis.fetch = realFetch;
});

const accessToken = async (claims = {}) => {
  const now = Math.floor(Date.now() / 1000);
  const head = `${json64({ alg: 'RS256', kid: 'k1' })}.${json64({ iss: `https://${TEAM}`, aud: [AUD], email: 'owner@example.com', exp: now + 600, ...claims })}`;
  const signature = await crypto.subtle.sign(ALG, keys.privateKey, new TextEncoder().encode(head));
  return `${head}.${Buffer.from(signature).toString('base64url')}`;
};

/** Minimal D1 stand-in that records statements and answers dashboard queries. */
const fakeDb = () => {
  const batches = [];
  const resultsFor = (sql) => {
    if (sql.includes('FROM events')) return [{ ts: '2026-12-24T09:00:00.000Z', event: 'click', slug: 'gousto', page: '/gousto/', country: 'GB', device: 'mobile' }];
    if (sql.includes('GROUP BY day')) return [{ day: new Date().toISOString().slice(0, 10), event: 'click', n: 1 }];
    return [{ event: 'click', slug: 'gousto', page: '/gousto/', ref: '', country: 'GB', device: 'mobile', n: 1 }];
  };
  return {
    batches,
    prepare: (sql) => ({ bind: (...args) => ({ sql, args, all: async () => ({ results: resultsFor(sql) }) }) }),
    batch: async (statements) => {
      batches.push(statements);
      return statements.map((s) => ({ results: resultsFor(s.sql) }));
    },
  };
};

let env;
let waits;
beforeEach(() => {
  waits = [];
  env = { DB: fakeDb(), ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD, ASSETS: { fetch: async () => new Response('asset') } };
});
const ctx = { waitUntil: (promise) => waits.push(promise) };
const call = async (path, init = {}) => {
  const response = await worker.fetch(new Request(`${ORIGIN}${path}`, init), env, ctx);
  await Promise.all(waits);
  return response;
};
const beacon = (body, headers = {}) =>
  call('/e', { method: 'POST', body: JSON.stringify(body), headers: { Origin: ORIGIN, 'User-Agent': UA, ...headers } });

describe('analytics beacon', () => {
  it('stores offer clicks both as a daily count and as a timestamped event', async () => {
    const response = await beacon({ e: 'click', o: 'gousto', p: '/gousto/' });
    assert.equal(response.status, 204);
    const [statements] = env.DB.batches;
    assert.equal(statements.length, 2);
    assert.match(statements[1].sql, /^INSERT INTO events/);
    const [ts, ...rest] = statements[1].args;
    assert.ok(Math.abs(Date.parse(ts) - Date.now()) < 5000, 'timestamped now');
    assert.deepEqual(rest, ['click', 'gousto', '/gousto/', '', 'mobile']);
  });

  it('keeps page views aggregate-only', async () => {
    await beacon({ e: 'view', p: '/' });
    assert.equal(env.DB.batches[0].length, 1);
    assert.match(env.DB.batches[0][0].sql, /^INSERT INTO daily/);
  });

  it('ignores the owner, who is signed in to Cloudflare Access', async () => {
    const response = await beacon({ e: 'click', o: 'gousto', p: '/gousto/' }, { Cookie: 'theme=dark; CF_Authorization=abc' });
    assert.equal(response.status, 204);
    assert.equal(env.DB.batches.length, 0);
  });
});

describe('/stats/ dashboard', () => {
  const privateHeaders = (response) => {
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, nofollow');
  };

  it('fails closed when Access is not configured', async () => {
    delete env.ACCESS_AUD;
    const response = await call('/stats/', { headers: { 'Cf-Access-Jwt-Assertion': await accessToken() } });
    assert.equal(response.status, 503);
    privateHeaders(response);
    assert.equal(env.DB.batches.length, 0);
  });

  it('refuses requests without a valid Access token', async () => {
    for (const token of [undefined, 'nonsense', await accessToken({ aud: ['another-app'] }), await accessToken({ exp: 1 })]) {
      const response = await call('/stats/', { headers: token ? { 'Cf-Access-Jwt-Assertion': token } : {} });
      assert.equal(response.status, 403, String(token).slice(0, 20));
      privateHeaders(response);
    }
    assert.equal(env.DB.batches.length, 0);
  });

  it('redirects /stats to /stats/', async () => {
    const response = await call('/stats?days=7');
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('Location'), `${ORIGIN}/stats/?days=7`);
  });

  it('serves the dashboard to the signed-in owner with a locked-down CSP', async () => {
    const response = await call('/stats/?days=7', { headers: { 'Cf-Access-Jwt-Assertion': await accessToken() } });
    assert.equal(response.status, 200);
    privateHeaders(response);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(DASHBOARD_CSS));
    assert.match(response.headers.get('Content-Security-Policy'), new RegExp(`^default-src 'none'; style-src 'sha256-${Buffer.from(digest).toString('base64').replace(/[+/]/g, '\\$&')}';`));
    const page = await response.text();
    assert.match(page, /Signed in as owner@example\.com/);
    assert.match(page, /<time datetime="2026-12-24T09:00:00.000Z">/);
    const [aggregate, , events] = env.DB.batches[0];
    assert.equal(aggregate.args[0], new Date(Date.now() - 6 * 86_400_000).toISOString().slice(0, 10));
    assert.deepEqual(events.args.slice(1), ['', 200]);
  });

  it('exports the click log as CSV', async () => {
    const response = await call('/stats/events.csv?offer=gousto', { headers: { 'Cf-Access-Jwt-Assertion': await accessToken() } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Content-Type'), 'text/csv; charset=utf-8');
    assert.match(response.headers.get('Content-Disposition'), /^attachment; filename="igac-clicks-\d{4}-\d{2}-\d{2}\.csv"$/);
    assert.match(await response.text(), /^timestamp_utc,.*\r\n2026-12-24T09:00:00\.000Z,click,gousto,Gousto,/);
  });

  it('404s anything else under /stats/ and rejects writes', async () => {
    const headers = { 'Cf-Access-Jwt-Assertion': await accessToken() };
    assert.equal((await call('/stats/secret', { headers })).status, 404);
    assert.equal((await call('/stats/', { method: 'POST', headers })).status, 405);
  });
});

describe('wrangler.jsonc routing', () => {
  it('runs the Worker first for every path it handles', async () => {
    const { readFile } = await import('node:fs/promises');
    const source = await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
    const config = JSON.parse(source.replace(/^\s*\/\/.*$/gm, ''));
    // With a run_worker_first list, unlisted POSTs (the beacon) get a 405 from the assets layer.
    for (const path of ['/e', '/stats', '/stats/*']) assert.ok(config.assets.run_worker_first.includes(path), path);
  });
});