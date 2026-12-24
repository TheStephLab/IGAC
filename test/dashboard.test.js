import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DASHBOARD_CSS, eventsCsv, parseDashboardQuery, renderDashboard, sinceDay } from '../src/lib/dashboard.js';
import { summarise } from '../src/lib/analytics.js';

const referrals = [
  { slug: 'gousto', name: 'Gousto', iGet: { headline: '£20 credit' } },
  { slug: 'monzo', name: 'Monzo', iGet: { headline: 'A bonus' } },
];
const NOW = new Date('2026-12-24T12:00:00Z');
const query = (search) => parseDashboardQuery(new URLSearchParams(search), referrals);

const rows = [
  { event: 'view', slug: '', page: '/gousto/', ref: 'google.com', country: 'GB', device: 'mobile', n: 40 },
  { event: 'click', slug: 'gousto', page: '/gousto/', ref: '', country: 'GB', device: 'mobile', n: 6 },
  { event: 'click', slug: 'monzo', page: '/', ref: '', country: 'GB', device: 'desktop', n: 2 },
];
const events = [
  { ts: '2026-07-01T09:15:30.000Z', event: 'click', slug: 'gousto', page: '/gousto/', country: 'GB', device: 'mobile' },
  { ts: '2026-01-10T23:59:00.000Z', event: 'copy', slug: 'monzo', page: '/', country: 'IE', device: 'desktop' },
];
const render = (over = {}) =>
  renderDashboard({
    summary: summarise(rows, referrals),
    series: [
      { day: '2026-12-23', event: 'view', n: 12 },
      { day: '2026-12-24', event: 'click', n: 3 },
      { day: '2026-12-24', event: 'copy', n: 1 },
    ],
    events,
    query: query(''),
    referrals,
    email: 'owner@example.com',
    now: NOW,
    ...over,
  });

describe('parseDashboardQuery', () => {
  it('defaults to the last 30 days of every offer', () => {
    assert.deepEqual(query(''), { days: 30, offer: '' });
  });

  it('accepts the supported ranges and known offers only', () => {
    assert.deepEqual(query('days=7&offer=gousto'), { days: 7, offer: 'gousto' });
    assert.deepEqual(query('days=all'), { days: 'all', offer: '' });
    assert.deepEqual(query('days=8&offer=nope'), { days: 30, offer: '' });
    assert.deepEqual(query('days=-1&offer=%3Cscript%3E'), { days: 30, offer: '' });
  });
});

describe('sinceDay', () => {
  it('includes today in the range', () => {
    assert.equal(sinceDay(7, NOW), '2026-12-18');
    assert.equal(sinceDay(30, NOW), '2026-11-25');
  });

  it('covers everything for "all"', () => {
    assert.equal(sinceDay('all', NOW), '0000-01-01');
  });
});

describe('renderDashboard', () => {
  it('is a private, self-contained page', () => {
    const page = render();
    assert.match(page, /^<!doctype html>/);
    assert.match(page, /<meta name="robots" content="noindex, nofollow">/);
    assert.ok(page.includes(`<style>${DASHBOARD_CSS}</style>`), 'only the hashed stylesheet is inlined');
    assert.doesNotMatch(page, /<script|style="|https?:\/\//, 'no scripts, inline styles or third-party requests');
  });

  it('shows totals and per-offer clicks', () => {
    const page = render();
    assert.match(page, /Offer clicks<\/dt>\s*<dd>8<\/dd>/);
    assert.match(page, /<a href="\?days=30&amp;offer=gousto">Gousto<\/a><\/th>\s*<td>40<\/td>\s*<td>6<\/td>/);
  });

  it('lists each click with a UK-local timestamp and a machine-readable time', () => {
    const page = render();
    assert.match(page, /<time datetime="2026-07-01T09:15:30.000Z">1 Jul 2026, 10:15:30<\/time>/, 'BST in summer');
    assert.match(page, /<time datetime="2026-01-10T23:59:00.000Z">10 Jan 2026, 23:59:00<\/time>/, 'GMT in winter');
    assert.ok(page.indexOf('Gousto</td>') < page.indexOf('Monzo</td>'), 'newest first, as supplied');
  });

  it('marks the selected range and keeps filters in the links', () => {
    const page = render({ query: query('days=7&offer=monzo') });
    assert.match(page, /<a href="\?days=7&amp;offer=monzo" aria-current="page">7 days<\/a>/);
    assert.match(page, /<a href="\?days=90&amp;offer=monzo">90 days<\/a>/);
    assert.match(page, /href="events\.csv\?days=7&amp;offer=monzo"/);
    assert.match(page, /<a href="\?days=7">All offers<\/a>/);
    assert.match(page, /Monzo/);
  });

  it('draws accessible daily charts', () => {
    const page = render();
    assert.match(page, /<svg[^>]*role="img"[^>]*aria-label="Offer clicks and copies per day: 4 in total, peak 4 on 24 Dec 2026"/);
    assert.match(page, /<title>23 Dec 2026: 12<\/title>/);
  });

  it('escapes everything that came from the database or identity provider', () => {
    const page = render({
      email: '<img src=x onerror=alert(1)>',
      events: [{ ...events[0], page: '/"><script>alert(1)</script>', country: '<b>' }],
    });
    assert.doesNotMatch(page, /<img src=x|<script>|<b>/);
  });

  it('explains when nothing has been recorded yet', () => {
    assert.match(render({ events: [] }), /No offer clicks or copies recorded/);
  });
});

describe('eventsCsv', () => {
  it('exports one row per click with the offer name', () => {
    const csv = eventsCsv(events, referrals);
    assert.equal(
      csv,
      [
        'timestamp_utc,event,offer,offer_name,page,country,device',
        '2026-07-01T09:15:30.000Z,click,gousto,Gousto,/gousto/,GB,mobile',
        '2026-01-10T23:59:00.000Z,copy,monzo,Monzo,/,IE,desktop',
        '',
      ].join('\r\n'),
    );
  });

  it('quotes awkward cells and neutralises spreadsheet formulas', () => {
    const csv = eventsCsv([{ ...events[0], page: '/a,"b"/', country: '=HYPERLINK("x")', device: '@SUM(A1)' }], referrals);
    assert.match(csv, /,"\/a,""b""\/","'=HYPERLINK\(""x""\)",'@SUM\(A1\)\r\n$/);
  });
});
