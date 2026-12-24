/**
 * Privacy-first click analytics: pure helpers shared by the Worker (src/worker.js) and `npm run stats`.
 * Events are counted in aggregate (offer clicks/copies are also logged individually with a timestamp) — no cookies,
 * IP addresses, full user agents or identifiers are ever stored.
 */

export const EVENTS = new Set(['view', 'click', 'copy']);
export const MAX_BODY_BYTES = 1024;
const SLUG = /^[a-z0-9-]{1,40}$/;
const CAMPAIGN = /^[a-z0-9._-]{1,40}$/;
const PAGE = /^\/[\w\-./%~]{0,199}$/;
const REF_PROTOCOLS = new Set(['http:', 'https:', 'android-app:']);

// Negative lookbehind keeps phones such as the CUBOT range from looking like bots.
const BOT_UA =
  /(?<!cu)bot\b|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|externalhit|curl|wget|python|httpclient|okhttp|node-fetch|axios|go-http|java\//i;
const SEARCH_HOST =
  /(?:^|\.)(?:google\.[a-z.]+|bing\.com|duckduckgo\.com|yahoo\.[a-z.]+|ecosia\.org|brave\.com|qwant\.com|startpage\.com|yandex\.[a-z.]+|baidu\.com)$|^com\.google\.android\.googlequicksearchbox$/;

const DIRECT = '(direct or internal)';

/** Bare, lowercase host of an external referrer; '' for internal, missing or non-web referrers. */
export const refHost = (referrer, ownHost) => {
  if (!referrer) return '';
  let url;
  try {
    url = new URL(referrer);
  } catch {
    return '';
  }
  if (!REF_PROTOCOLS.has(url.protocol) || !url.hostname) return '';
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  return host === ownHost.toLowerCase().replace(/^www\./, '') ? '' : host;
};

/**
 * Validates a beacon body ({ e, o?, p, r?, s? }) and returns a normalised event, or null if anything is off.
 * Only views keep a traffic source: the utm_source campaign tag when present, otherwise the referrer host.
 */
export const parseEvent = (body, { host }) => {
  if (typeof body !== 'string' || new TextEncoder().encode(body).length > MAX_BODY_BYTES) return null;
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data) || !EVENTS.has(data.e)) return null;

  const page = typeof data.p === 'string' ? data.p.split(/[?#]/)[0] : '';
  if (!PAGE.test(page)) return null;

  if (data.e !== 'view') {
    if (typeof data.o !== 'string' || !SLUG.test(data.o)) return null;
    return { event: data.e, slug: data.o, page, ref: '' };
  }
  const campaign = typeof data.s === 'string' ? data.s.toLowerCase() : '';
  const ref = CAMPAIGN.test(campaign) ? `utm:${campaign}` : refHost(typeof data.r === 'string' ? data.r : '', host);
  return { event: 'view', slug: '', page, ref };
};

export const isBot = (userAgent) => !userAgent || BOT_UA.test(userAgent);

export const deviceClass = (userAgent = '') => {
  if (/ipad|tablet|kindle|silk|android(?!.*mobile)/i.test(userAgent)) return 'tablet';
  if (/mobi|iphone|ipod|android/i.test(userAgent)) return 'mobile';
  return 'desktop';
};

export const isSearchEngine = (host) => SEARCH_HOST.test(host);

/** First £ amount in a reward headline (e.g. "Gousto credit (around £20)" → 20), or null when there isn't one. */
export const rewardValue = (headline) => {
  const match = /£\s?(\d[\d,]*(?:\.\d+)?)/.exec(headline ?? '');
  return match ? Number(match[1].replaceAll(',', '')) : null;
};

const ratio = (part, whole) => (whole > 0 ? Math.round((part / whole) * 10000) / 10000 : null);
const money = (n) => Math.round(n * 100) / 100;

const tally = (rows, key) => {
  const counts = new Map();
  for (const row of rows) counts.set(key(row), (counts.get(key(row)) ?? 0) + row.n);
  return [...counts].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
};

/**
 * Turns aggregate rows ({ event, slug, page, ref, country, device, n }) into a return-on-investment summary.
 * `conversion` is the assumed share of clicks/copies that become a paid referral; `values` overrides £ per referral.
 */
export const summarise = (rows, referrals, { conversion = 0.1, values = {} } = {}) => {
  const views = rows.filter((r) => r.event === 'view');
  const outbound = rows.filter((r) => r.event !== 'view');
  const sum = (list) => list.reduce((total, r) => total + r.n, 0);
  const totalViews = sum(views);
  const clicks = sum(outbound.filter((r) => r.event === 'click'));
  const copies = sum(outbound.filter((r) => r.event === 'copy'));

  const known = new Map(referrals.map((r) => [r.slug, r]));
  const slugs = [...new Set([...referrals.map((r) => r.slug), ...outbound.map((r) => r.slug)])];
  const offers = slugs
    .map((slug) => {
      const referral = known.get(slug);
      const onPage = (r) => r.page.endsWith(`/${slug}/`);
      const mine = outbound.filter((r) => r.slug === slug);
      const pageViews = sum(views.filter(onPage));
      const offerClicks = sum(mine.filter((r) => r.event === 'click'));
      const offerCopies = sum(mine.filter((r) => r.event === 'copy'));
      const value = values[slug] ?? (referral ? rewardValue(referral.iGet?.headline) : null);
      return {
        slug,
        name: referral?.name ?? slug,
        pageViews,
        clicks: offerClicks,
        copies: offerCopies,
        pageCtr: ratio(sum(mine.filter(onPage)), pageViews),
        value,
        estimated: value == null ? null : money((offerClicks + offerCopies) * conversion * value),
      };
    })
    .sort((a, b) => b.clicks + b.copies - (a.clicks + a.copies) || b.pageViews - a.pageViews || a.name.localeCompare(b.name));

  const sources = tally(views, (r) => r.ref || DIRECT).map(([source, n]) => ({ source, views: n }));
  const searchViews = sum(views.filter((r) => isSearchEngine(r.ref)));
  return {
    totals: {
      views: totalViews,
      clicks,
      copies,
      ctr: ratio(clicks + copies, totalViews),
      estimated: money(offers.reduce((total, o) => total + (o.estimated ?? 0), 0)),
    },
    offers,
    sources,
    search: { views: searchViews, share: ratio(searchViews, totalViews) },
    devices: tally(views, (r) => r.device || 'unknown').map(([name, n]) => ({ name, views: n })),
    countries: tally(views, (r) => r.country || '??').map(([name, n]) => ({ name, views: n })),
  };
};

export const pct = (r) => (r == null ? '–' : `${Math.round(r * 1000) / 10}%`);
export const gbp = (n) => (n == null ? '?' : `£${Number.isInteger(n) ? n : n.toFixed(2)}`);

const table = (headers, rows) => {
  const widths = headers.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i]).length)));
  const line = (cells) => cells.map((c, i) => (i === 0 ? String(c).padEnd(widths[i]) : String(c).padStart(widths[i]))).join('  ');
  return [line(headers), widths.map((w) => '─'.repeat(w)).join('  '), ...rows.map(line)].join('\n');
};

/** Plain-text report for the terminal. */
export const formatReport = (summary, { days, conversion = 0.1, top = 10 }) => {
  const { totals, offers, sources, search, devices, countries } = summary;
  const share = (list) => list.slice(0, top).map((d) => [d.name, d.views, pct(ratio(d.views, totals.views))]);
  return [
    `I Get A Cut — last ${days} days`,
    '',
    table(
      ['Totals', 'Value'],
      [
        ['Views', totals.views],
        ['Offer clicks', totals.clicks],
        ['Link/code copies', totals.copies],
        ['Click-through rate', pct(totals.ctr)],
        ['Search engine share', pct(search.share)],
        ['Estimated earnings', gbp(totals.estimated)],
      ],
    ),
    '',
    table(
      ['Offer', 'Page views', 'Clicks', 'Copies', 'Page CTR', 'Reward', 'Est. earnings'],
      offers.map((o) => [o.name, o.pageViews, o.clicks, o.copies, pct(o.pageCtr), gbp(o.value), gbp(o.estimated)]),
    ),
    '',
    table(['Traffic source', 'Views', 'Share'], sources.slice(0, top).map((s) => [s.source, s.views, pct(ratio(s.views, totals.views))])),
    '',
    table(['Device', 'Views', 'Share'], share(devices)),
    '',
    table(['Country', 'Views', 'Share'], share(countries)),
    '',
    `Estimated earnings assume ${pct(conversion)} of clicks and copies convert into a paid referral (change with --conversion),`,
    'valued at the £ amount in each "I get" headline ("?" where there is none — set one with --value slug=amount).',
    'Clicks are intent, not sign-ups: check each provider’s referral dashboard for actual rewards.',
    '',
  ].join('\n');
};
