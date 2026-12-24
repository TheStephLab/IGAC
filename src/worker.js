import { deviceClass, isBot, parseEvent } from './lib/analytics.js';

const UPSERT = `INSERT INTO daily (day, event, slug, page, ref, country, device, n) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1)
ON CONFLICT (day, event, slug, page, ref, country, device) DO UPDATE SET n = n + 1`;

const noContent = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

/** Same-origin beacons only. Browsers send Origin on POST; Sec-Fetch-Site covers the few that don't. */
const isSameOrigin = (request, url) => {
  const origin = request.headers.get('Origin');
  return origin ? origin === url.origin : request.headers.get('Sec-Fetch-Site') === 'same-origin';
};

/**
 * Records one cookieless analytics event as an aggregate daily counter.
 * The visitor's IP is used only as an in-memory rate-limit key; nothing identifying is stored.
 */
const recordEvent = async (request, env, ctx, url) => {
  if (!isSameOrigin(request, url)) return new Response('Forbidden', { status: 403 });
  const userAgent = request.headers.get('User-Agent') ?? '';
  // Always 204 for bots, duplicates and previews so nothing about the filtering leaks back.
  if (!env.DB || isBot(userAgent)) return noContent();
  if (env.BEACON_LIMIT) {
    const { success } = await env.BEACON_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' });
    if (!success) return noContent();
  }

  const event = parseEvent(await request.text(), { host: url.hostname });
  if (!event) return new Response('Bad Request', { status: 400 });
  const day = new Date().toISOString().slice(0, 10);
  const country = /^[A-Z]{2}$/.test(request.cf?.country ?? '') ? request.cf.country : '';
  ctx.waitUntil(
    env.DB.prepare(UPSERT)
      .bind(day, event.event, event.slug, event.page, event.ref, country, deviceClass(userAgent))
      .run()
      .catch((error) => console.error('analytics write failed', error)),
  );
  return noContent();
};

export default {
  /** Static assets are served before this runs; the Worker only sees the beacon and requests for missing files. */
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.endsWith('/e') && request.method === 'POST') return recordEvent(request, env, ctx, url);
    return env.ASSETS.fetch(request);
  },
};
