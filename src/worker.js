import { createAccessVerifier } from './lib/access.js';
import { deviceClass, isBot, parseEvent, summarise } from './lib/analytics.js';
import { CSV_LIMIT, DASHBOARD_CSS, EVENT_LIMIT, eventsCsv, parseDashboardQuery, renderDashboard, sinceDay } from './lib/dashboard.js';
import referrals from './data/referrals.json' with { type: 'json' };

const UPSERT = `INSERT INTO daily (day, event, slug, page, ref, country, device, n) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1)
ON CONFLICT (day, event, slug, page, ref, country, device) DO UPDATE SET n = n + 1`;
const INSERT_EVENT = 'INSERT INTO events (ts, event, slug, page, country, device) VALUES (?1, ?2, ?3, ?4, ?5, ?6)';
const AGGREGATE = `SELECT event, slug, page, ref, country, device, SUM(n) AS n FROM daily WHERE day >= ?1
GROUP BY event, slug, page, ref, country, device`;
const SERIES = 'SELECT day, event, SUM(n) AS n FROM daily WHERE day >= ?1 GROUP BY day, event ORDER BY day';
const EVENTS = `SELECT ts, event, slug, page, country, device FROM events WHERE ts >= ?1 AND (?2 = '' OR slug = ?2)
ORDER BY ts DESC LIMIT ?3`;

const noContent = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

/** Same-origin beacons only. Browsers send Origin on POST; Sec-Fetch-Site covers the few that don't. */
const isSameOrigin = (request, url) => {
  const origin = request.headers.get('Origin');
  return origin ? origin === url.origin : request.headers.get('Sec-Fetch-Site') === 'same-origin';
};

/** Anyone signed in to Cloudflare Access for /stats/ (i.e. the site owner) carries this cookie on every page. */
const isOwner = (request) => /(?:^|;\s*)CF_Authorization=/.test(request.headers.get('Cookie') ?? '');

/**
 * Records one cookieless analytics event: always as an aggregate daily counter, and for offer clicks and copies also
 * as a timestamped row. The visitor's IP is used only as an in-memory rate-limit key; nothing identifying is stored.
 */
const recordEvent = async (request, env, ctx, url) => {
  if (!isSameOrigin(request, url)) return new Response('Forbidden', { status: 403 });
  const userAgent = request.headers.get('User-Agent') ?? '';
  // Always 204 for bots, the owner, duplicates and previews so nothing about the filtering leaks back.
  if (!env.DB || isBot(userAgent) || isOwner(request)) return noContent();
  if (env.BEACON_LIMIT) {
    const { success } = await env.BEACON_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' });
    if (!success) return noContent();
  }

  const event = parseEvent(await request.text(), { host: url.hostname });
  if (!event) return new Response('Bad Request', { status: 400 });
  const ts = new Date().toISOString();
  const country = /^[A-Z]{2}$/.test(request.cf?.country ?? '') ? request.cf.country : '';
  const device = deviceClass(userAgent);
  const statements = [env.DB.prepare(UPSERT).bind(ts.slice(0, 10), event.event, event.slug, event.page, event.ref, country, device)];
  if (event.event !== 'view') {
    statements.push(env.DB.prepare(INSERT_EVENT).bind(ts, event.event, event.slug, event.page, country, device));
  }
  ctx.waitUntil(env.DB.batch(statements).catch((error) => console.error('analytics write failed', error)));
  return noContent();
};

let styleHash;
const dashboardCsp = async () => {
  styleHash ??= crypto.subtle
    .digest('SHA-256', new TextEncoder().encode(DASHBOARD_CSS))
    .then((digest) => btoa(String.fromCharCode(...new Uint8Array(digest))));
  return `default-src 'none'; style-src 'sha256-${await styleHash}'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;
};

/** Every /stats response is private: never cached, indexed, framed or leaked via Referer. */
const privateResponse = (body, { status = 200, type = 'text/plain; charset=utf-8', headers = {} } = {}) =>
  new Response(body, {
    status,
    headers: {
      'Content-Type': type,
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      ...headers,
    },
  });

let verifier;
const verifierFor = (env) => {
  const key = `${env.ACCESS_TEAM_DOMAIN}\n${env.ACCESS_AUD}`;
  if (verifier?.key !== key) verifier = { key, verify: createAccessVerifier({ teamDomain: env.ACCESS_TEAM_DOMAIN, audience: env.ACCESS_AUD }) };
  return verifier.verify;
};

/**
 * The private dashboard. Cloudflare Access sits in front of /stats/ and signs every request it lets through; the
 * token is verified here as well so the page fails closed if Access is ever removed or misconfigured.
 */
const stats = async (request, env, url) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') return privateResponse('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  if (url.pathname === '/stats') return Response.redirect(`${url.origin}/stats/${url.search}`, 301);
  if (!env.DB || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) {
    return privateResponse('The stats dashboard is not configured. See "Analytics dashboard" in the README.', { status: 503 });
  }

  let claims;
  try {
    claims = await verifierFor(env)(request.headers.get('Cf-Access-Jwt-Assertion'));
  } catch (error) {
    console.error('Access verification failed', error);
    return privateResponse('Could not verify your sign-in. Try again shortly.', { status: 503 });
  }
  if (!claims) return privateResponse('Forbidden', { status: 403 });

  const route = url.pathname.slice('/stats/'.length);
  if (route !== '' && route !== 'events.csv') return privateResponse('Not Found', { status: 404 });

  const query = parseDashboardQuery(url.searchParams, referrals);
  const now = new Date();
  const since = sinceDay(query.days, now);
  if (route === 'events.csv') {
    const { results } = await env.DB.prepare(EVENTS).bind(since, query.offer, CSV_LIMIT).all();
    return privateResponse(eventsCsv(results, referrals), {
      type: 'text/csv; charset=utf-8',
      headers: { 'Content-Disposition': `attachment; filename="igac-clicks-${now.toISOString().slice(0, 10)}.csv"` },
    });
  }

  const [aggregate, series, events] = await env.DB.batch([
    env.DB.prepare(AGGREGATE).bind(since),
    env.DB.prepare(SERIES).bind(since),
    env.DB.prepare(EVENTS).bind(since, query.offer, EVENT_LIMIT),
  ]);
  const page = renderDashboard({
    summary: summarise(aggregate.results, referrals),
    series: series.results,
    events: events.results,
    query,
    referrals,
    email: claims.email ?? claims.common_name ?? '',
    now,
  });
  return privateResponse(page, { type: 'text/html; charset=utf-8', headers: { 'Content-Security-Policy': await dashboardCsp() } });
};

export default {
  /**
   * Static assets are served before this runs, except /stats (see run_worker_first in wrangler.jsonc). The Worker only
   * sees the beacon, the private dashboard and requests for missing files.
   */
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/stats' || url.pathname.startsWith('/stats/')) return stats(request, env, url);
    if (url.pathname.endsWith('/e') && request.method === 'POST') return recordEvent(request, env, ctx, url);
    return env.ASSETS.fetch(request);
  },
};
