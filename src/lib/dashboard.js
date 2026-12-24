/**
 * The private /stats/ dashboard: pure rendering so it can be tested without a Worker or database.
 * Everything interpolated goes through the escaping `html` template; the page has no scripts and no external requests,
 * so the Worker can serve it with a CSP that allows only the hash of DASHBOARD_CSS.
 */
import { gbp, pct } from './analytics.js';
import { html, raw } from './html.js';

export const RANGES = [7, 30, 90, 365, 'all'];
export const DEFAULT_DAYS = 30;
export const EVENT_LIMIT = 200;
export const CSV_LIMIT = 50_000;
const RANGE_LABELS = { 7: '7 days', 30: '30 days', 90: '90 days', 365: '12 months', all: 'All time' };
const EVENT_LABELS = { click: 'Click', copy: 'Copy' };
const DAY_MS = 86_400_000;

const dayLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const ukTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Europe/London',
});
const formatDay = (day) => dayLabel.format(new Date(`${day}T00:00:00Z`));
const isoDay = (date) => date.toISOString().slice(0, 10);

/** Reads ?days= and ?offer=, falling back to the defaults for anything unexpected. */
export const parseDashboardQuery = (params, referrals) => {
  const requested = params.get('days');
  const days = RANGES.find((r) => String(r) === requested) ?? DEFAULT_DAYS;
  const offer = params.get('offer') ?? '';
  return { days, offer: referrals.some((r) => r.slug === offer) ? offer : '' };
};

/** First UTC day (inclusive) of a range ending today. */
export const sinceDay = (days, now = new Date()) =>
  days === 'all' ? '0000-01-01' : isoDay(new Date(now.getTime() - (days - 1) * DAY_MS));

const link = ({ days, offer }) => `?days=${days}${offer ? `&offer=${offer}` : ''}`;

const dayRange = (from, to) => {
  const out = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += DAY_MS) out.push(isoDay(new Date(t)));
  return out;
};

/** Accessible SVG bar chart of one count per day. */
const barChart = (label, points) => {
  const total = points.reduce((sum, p) => sum + p.n, 0);
  const peak = points.reduce((best, p) => (p.n > best.n ? p : best), { n: 0 });
  const width = Math.max(points.length, 1) * 10;
  const height = 120;
  const scale = peak.n ? (height - 4) / peak.n : 0;
  const summary = peak.n ? `${total} in total, peak ${peak.n} on ${formatDay(peak.day)}` : 'none recorded';
  return html`<figure class="chart">
    <figcaption>${label}</figcaption>
    <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="${label}: ${summary}">
      ${points.map((p, i) => {
        if (!p.n) return null;
        const h = Math.max(p.n * scale, 1.5);
        return html`<rect x="${i * 10 + 1}" y="${height - h}" width="8" height="${h}"><title>${formatDay(p.day)}: ${p.n}</title></rect>`;
      })}
    </svg>
    <p class="axis"><span>${points.length ? formatDay(points[0].day) : ''}</span><span>${points.length ? formatDay(points.at(-1).day) : ''}</span></p>
  </figure>`;
};

const shareTable = (caption, rows, total) =>
  html`<table>
    <caption>${caption}</caption>
    <thead><tr><th scope="col">Name</th><th scope="col">Views</th><th scope="col">Share</th></tr></thead>
    <tbody>${rows.slice(0, 10).map((r) => html`<tr><th scope="row">${r.name}</th><td>${r.views}</td><td>${pct(total ? r.views / total : null)}</td></tr>`)}</tbody>
  </table>`;

/**
 * @param {object} data
 * @param {ReturnType<import('./analytics.js').summarise>} data.summary Aggregates for the selected range.
 * @param {{ day: string, event: string, n: number }[]} data.series Daily totals per event type.
 * @param {{ ts: string, event: string, slug: string, page: string, country: string, device: string }[]} data.events Newest first.
 */
export const renderDashboard = ({ summary, series, events, query, referrals, email, now = new Date() }) => {
  const names = new Map(referrals.map((r) => [r.slug, r.name]));
  const { totals } = summary;
  const today = isoDay(now);
  const first = query.days === 'all' ? (series.map((s) => s.day).sort()[0] ?? today) : sinceDay(query.days, now);
  const days = dayRange(first, today);
  const perDay = (types) => {
    const counts = new Map();
    for (const s of series) if (types.includes(s.event)) counts.set(s.day, (counts.get(s.day) ?? 0) + s.n);
    return days.map((day) => ({ day, n: counts.get(day) ?? 0 }));
  };
  const offerName = query.offer ? names.get(query.offer) : '';
  const csv = `events.csv${link(query)}`;

  return `<!doctype html>${html`<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="data:,">
<title>Stats · I Get A Cut</title>
<style>${raw(DASHBOARD_CSS)}</style>
</head>
<body>
<header>
  <h1>I Get A Cut stats</h1>
  <p class="meta">Signed in as ${email || 'unknown'} · <a href="/">Back to the site</a></p>
  <nav aria-label="Date range"><ul>
    ${RANGES.map((days) => html`<li><a href="${link({ ...query, days })}"${days === query.days ? raw(' aria-current="page"') : ''}>${RANGE_LABELS[days]}</a></li>`)}
  </ul></nav>
</header>
<main>
  <section aria-labelledby="totals">
    <h2 id="totals">Totals · ${RANGE_LABELS[query.days]}</h2>
    <dl class="totals">
      <div><dt>Page views</dt><dd>${totals.views}</dd></div>
      <div><dt>Offer clicks</dt><dd>${totals.clicks}</dd></div>
      <div><dt>Link/code copies</dt><dd>${totals.copies}</dd></div>
      <div><dt>Click-through rate</dt><dd>${pct(totals.ctr)}</dd></div>
      <div><dt>Search engine share</dt><dd>${pct(summary.search.share)}</dd></div>
      <div><dt>Estimated earnings*</dt><dd>${gbp(totals.estimated)}</dd></div>
    </dl>
    <div class="charts">
      ${barChart('Offer clicks and copies per day', perDay(['click', 'copy']))}
      ${barChart('Page views per day', perDay(['view']))}
    </div>
  </section>

  <section aria-labelledby="offers">
    <h2 id="offers">By offer</h2>
    <div class="scroll"><table>
      <thead><tr><th scope="col">Offer</th><th scope="col">Page views</th><th scope="col">Clicks</th><th scope="col">Copies</th><th scope="col">Page CTR</th><th scope="col">Reward</th><th scope="col">Est. earnings*</th></tr></thead>
      <tbody>${summary.offers.map(
        (o) => html`<tr><th scope="row"><a href="${link({ days: query.days, offer: o.slug })}">${o.name}</a></th><td>${o.pageViews}</td><td>${o.clicks}</td><td>${o.copies}</td><td>${pct(o.pageCtr)}</td><td>${gbp(o.value)}</td><td>${gbp(o.estimated)}</td></tr>`,
      )}</tbody>
    </table></div>
    <p class="note">* Assumes 10% of clicks and copies become a paid referral, valued at the £ amount in each “I get” headline. Check each provider’s referral dashboard for actual rewards.</p>
  </section>

  <section aria-labelledby="log">
    <h2 id="log">Latest clicks and copies${offerName ? ` · ${offerName}` : ''}</h2>
    <p class="meta">
      ${offerName ? html`<a href="${link({ days: query.days })}">All offers</a> · ` : ''}<a href="${csv}" download>Download CSV</a> · times are UK local time
    </p>
    ${
      events.length
        ? html`<div class="scroll"><table class="log">
      <thead><tr><th scope="col">Time</th><th scope="col">Event</th><th scope="col">Offer</th><th scope="col">Page</th><th scope="col">Country</th><th scope="col">Device</th></tr></thead>
      <tbody>${events.map(
        (e) => html`<tr><td><time datetime="${e.ts}">${ukTime.format(new Date(e.ts))}</time></td><td>${EVENT_LABELS[e.event] ?? e.event}</td><td>${names.get(e.slug) ?? e.slug}</td><td>${e.page}</td><td>${e.country || '??'}</td><td>${e.device || 'unknown'}</td></tr>`,
      )}</tbody>
    </table></div>
    ${events.length >= EVENT_LIMIT ? html`<p class="note">Showing the latest ${EVENT_LIMIT}. Download the CSV for the full list.</p>` : ''}`
        : html`<p>No offer clicks or copies recorded in this period yet.</p>`
    }
  </section>

  <section aria-labelledby="audience">
    <h2 id="audience">Audience</h2>
    <div class="grid">
      ${shareTable('Traffic sources', summary.sources.map((s) => ({ name: s.source, views: s.views })), totals.views)}
      ${shareTable('Devices', summary.devices, totals.views)}
      ${shareTable('Countries', summary.countries, totals.views)}
    </div>
  </section>
</main>
</body>
</html>`}`;
};

const CSV_COLUMNS = ['timestamp_utc', 'event', 'offer', 'offer_name', 'page', 'country', 'device'];

const csvCell = (value) => {
  let text = String(value ?? '');
  // A leading = + - @ (or tab/CR) makes spreadsheets evaluate the cell as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/** RFC 4180 CSV of individual events, safe to open in a spreadsheet. */
export const eventsCsv = (events, referrals) => {
  const names = new Map(referrals.map((r) => [r.slug, r.name]));
  const rows = events.map((e) => [e.ts, e.event, e.slug, names.get(e.slug) ?? '', e.page, e.country, e.device]);
  return [CSV_COLUMNS, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
};

export const DASHBOARD_CSS = `:root{color-scheme:light dark;--bg:#fbfaf7;--fg:#1d1b18;--muted:#5f5a52;--line:#e2ddd3;--accent:#b4441b;--bar:#c4582b;--card:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#161412;--fg:#f1ede6;--muted:#a9a296;--line:#34302b;--accent:#f08a5d;--bar:#e0703f;--card:#1e1b18}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif}
header,main{max-width:72rem;margin:0 auto;padding:1rem}header{padding-block:1.5rem 0}h1{margin:0;font-size:1.6rem}
h2{font-size:1.15rem;margin:2.5rem 0 .75rem}a{color:var(--accent)}a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.meta,.note,.axis,figcaption,caption{color:var(--muted);font-size:.875rem}
nav ul{display:flex;flex-wrap:wrap;gap:.5rem;list-style:none;padding:0;margin:1rem 0 0}
nav a{display:inline-block;padding:.35rem .8rem;border:1px solid var(--line);border-radius:999px;text-decoration:none}
nav a[aria-current]{background:var(--accent);border-color:var(--accent);color:var(--bg)}
.totals{display:grid;grid-template-columns:repeat(auto-fit,minmax(10rem,1fr));gap:.75rem;margin:0}
.totals div{background:var(--card);border:1px solid var(--line);border-radius:.5rem;padding:.75rem 1rem}
dt{color:var(--muted);font-size:.875rem}dd{margin:0;font-size:1.6rem;font-weight:700;font-variant-numeric:tabular-nums}
.charts,.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(18rem,1fr));gap:1.5rem;margin-top:1.5rem;align-items:start}
figure{margin:0}svg{display:block;width:100%;height:8rem;background:var(--card);border:1px solid var(--line);border-radius:.5rem}
rect{fill:var(--bar)}.axis{display:flex;justify-content:space-between;margin:.25rem 0 0}
.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}caption{text-align:left;padding-bottom:.25rem}
th,td{padding:.4rem .6rem;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}
th:first-child,.log td{text-align:left}thead th{color:var(--muted);font-weight:600;font-size:.875rem}
tbody th{font-weight:600}`;
