import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  deviceClass,
  formatReport,
  isBot,
  isSearchEngine,
  parseEvent,
  refHost,
  rewardValue,
  summarise,
} from '../src/lib/analytics.js';

const HOST = 'igac.example.workers.dev';
const body = (data) => JSON.stringify(data);

const UA = {
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  androidPhone:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  androidTablet: 'Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  ipad: 'Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  cubot: 'Mozilla/5.0 (Linux; Android 9; CUBOT X19) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
};

describe('parseEvent', () => {
  it('accepts a page view and keeps only the referrer host', () => {
    assert.deepEqual(parseEvent(body({ e: 'view', p: '/gousto/', r: 'https://www.google.co.uk/search?q=gousto+code' }), { host: HOST }), {
      event: 'view',
      slug: '',
      page: '/gousto/',
      ref: 'google.co.uk',
    });
  });

  it('prefers a utm_source campaign tag over the referrer', () => {
    assert.equal(parseEvent(body({ e: 'view', p: '/', r: 'https://t.co/x', s: 'Reddit' }), { host: HOST }).ref, 'utm:reddit');
    assert.equal(parseEvent(body({ e: 'view', p: '/', r: 'https://t.co/x', s: 'bad source!' }), { host: HOST }).ref, 't.co');
  });

  it('accepts clicks and copies for a valid offer slug, without a referrer', () => {
    assert.deepEqual(parseEvent(body({ e: 'click', o: 'naked-wines', p: '/', r: 'https://bing.com/' }), { host: HOST }), {
      event: 'click',
      slug: 'naked-wines',
      page: '/',
      ref: '',
    });
    assert.equal(parseEvent(body({ e: 'copy', o: 'gousto', p: '/gousto/' }), { host: HOST }).event, 'copy');
  });

  it('strips any query string or fragment from the page path', () => {
    assert.equal(parseEvent(body({ e: 'view', p: '/?q=bank#search' }), { host: HOST }).page, '/');
  });

  it('rejects malformed, oversized or unexpected input', () => {
    const bad = [
      'not json',
      'null',
      '[]',
      body({ e: 'hover', p: '/' }),
      body({ e: 'click', p: '/' }),
      body({ e: 'click', o: 'Not A Slug', p: '/' }),
      body({ e: 'click', o: 'x'.repeat(41), p: '/' }),
      body({ e: 'view', p: 'https://evil.example/' }),
      body({ e: 'view', p: `/${'a'.repeat(200)}` }),
      body({ e: 'view' }),
      body({ e: 'view', p: '/', pad: 'x'.repeat(1100) }),
    ];
    for (const input of bad) assert.equal(parseEvent(input, { host: HOST }), null, input.slice(0, 60));
  });
});

describe('refHost', () => {
  it('returns a bare lowercase host for external referrers', () => {
    assert.equal(refHost('https://WWW.Reddit.com/r/UKPersonalFinance/', HOST), 'reddit.com');
    assert.equal(refHost('android-app://com.google.android.googlequicksearchbox/', HOST), 'com.google.android.googlequicksearchbox');
  });

  it('ignores internal, missing and non-web referrers', () => {
    for (const ref of [`https://${HOST}/gousto/`, '', undefined, 'not a url', 'javascript:alert(1)', 'file:///c:/x']) {
      assert.equal(refHost(ref, HOST), '', String(ref));
    }
  });
});

describe('isBot', () => {
  it('flags crawlers, headless browsers, audits and scripts', () => {
    for (const ua of [
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse',
      'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
      'curl/8.9.1',
      'python-requests/2.32.3',
      '',
      undefined,
    ]) {
      assert.equal(isBot(ua), true, String(ua));
    }
  });

  it('does not flag real browsers', () => {
    for (const ua of Object.values(UA)) assert.equal(isBot(ua), false, ua);
  });
});

describe('deviceClass', () => {
  it('classifies phones, tablets and desktops', () => {
    assert.equal(deviceClass(UA.iphone), 'mobile');
    assert.equal(deviceClass(UA.androidPhone), 'mobile');
    assert.equal(deviceClass(UA.ipad), 'tablet');
    assert.equal(deviceClass(UA.androidTablet), 'tablet');
    assert.equal(deviceClass(UA.windows), 'desktop');
  });
});

describe('isSearchEngine', () => {
  it('recognises the main search engines, including country domains and apps', () => {
    for (const host of ['google.co.uk', 'google.com', 'bing.com', 'duckduckgo.com', 'search.yahoo.com', 'ecosia.org', 'search.brave.com', 'com.google.android.googlequicksearchbox']) {
      assert.equal(isSearchEngine(host), true, host);
    }
    for (const host of ['reddit.com', 'googleblog.example', '', 'utm:google']) assert.equal(isSearchEngine(host), false, host);
  });
});

describe('rewardValue', () => {
  it('reads the first pound amount in a headline', () => {
    assert.equal(rewardValue('£50 account credit'), 50);
    assert.equal(rewardValue('Naked Wines credit (around £10)'), 10);
    assert.equal(rewardValue('Up to £1,250 cashback'), 1250);
    assert.equal(rewardValue('£7.50 voucher'), 7.5);
  });

  it('returns null when there is no amount to read', () => {
    assert.equal(rewardValue('The same cash bonus as you'), null);
    assert.equal(rewardValue('20% of your first purchase as AirVPN credit'), null);
  });
});

describe('summarise', () => {
  const referrals = [
    { slug: 'gousto', name: 'Gousto', iGet: { headline: 'Gousto credit (around £20)' } },
    { slug: 'monzo', name: 'Monzo', iGet: { headline: 'The same cash bonus as you' } },
    { slug: 'airbnb', name: 'Airbnb', iGet: { headline: 'A cash reward' } },
  ];
  const rows = [
    { event: 'view', slug: '', page: '/', ref: 'google.co.uk', country: 'GB', device: 'mobile', n: 60 },
    { event: 'view', slug: '', page: '/', ref: '', country: 'GB', device: 'desktop', n: 20 },
    { event: 'view', slug: '', page: '/gousto/', ref: 'utm:reddit', country: 'GB', device: 'mobile', n: 15 },
    { event: 'view', slug: '', page: '/gousto/', ref: 'bing.com', country: 'IE', device: 'desktop', n: 5 },
    { event: 'click', slug: 'gousto', page: '/gousto/', ref: '', country: 'GB', device: 'mobile', n: 4 },
    { event: 'click', slug: 'gousto', page: '/', ref: '', country: 'GB', device: 'mobile', n: 6 },
    { event: 'copy', slug: 'gousto', page: '/gousto/', ref: '', country: 'GB', device: 'mobile', n: 1 },
    { event: 'click', slug: 'monzo', page: '/', ref: '', country: 'GB', device: 'desktop', n: 4 },
    { event: 'click', slug: 'retired-offer', page: '/', ref: '', country: 'GB', device: 'desktop', n: 2 },
  ];

  it('totals views and outbound actions, with the click-through rate', () => {
    const { totals } = summarise(rows, referrals);
    assert.deepEqual(
      { views: totals.views, clicks: totals.clicks, copies: totals.copies },
      { views: 100, clicks: 16, copies: 1 },
    );
    assert.equal(totals.ctr, 0.17);
  });

  it('ranks offers by outbound actions with page CTR and estimated earnings', () => {
    const { offers } = summarise(rows, referrals, { conversion: 0.1, values: { monzo: 50 } });
    assert.deepEqual(
      offers.map((o) => [o.slug, o.pageViews, o.clicks, o.copies, o.pageCtr, o.value, o.estimated]),
      [
        ['gousto', 20, 10, 1, 0.25, 20, 22],
        ['monzo', 0, 4, 0, null, 50, 20],
        ['retired-offer', 0, 2, 0, null, null, null],
        ['airbnb', 0, 0, 0, null, null, null],
      ],
    );
  });

  it('adds up only the earnings it can estimate', () => {
    assert.equal(summarise(rows, referrals, { conversion: 0.1, values: { monzo: 50 } }).totals.estimated, 42);
  });

  it('breaks traffic down by source, device and country', () => {
    const s = summarise(rows, referrals);
    assert.deepEqual(s.sources.slice(0, 3), [
      { source: 'google.co.uk', views: 60 },
      { source: '(direct or internal)', views: 20 },
      { source: 'utm:reddit', views: 15 },
    ]);
    assert.equal(s.search.views, 65);
    assert.equal(s.search.share, 0.65);
    assert.deepEqual(s.devices, [
      { name: 'mobile', views: 75 },
      { name: 'desktop', views: 25 },
    ]);
    assert.deepEqual(s.countries, [
      { name: 'GB', views: 95 },
      { name: 'IE', views: 5 },
    ]);
  });

  it('copes with no data at all', () => {
    const s = summarise([], referrals);
    assert.equal(s.totals.views, 0);
    assert.equal(s.totals.ctr, null);
    assert.equal(s.search.share, null);
  });
});

describe('formatReport', () => {
  it('renders a readable plain-text report', () => {
    const rows = [
      { event: 'view', slug: '', page: '/gousto/', ref: 'google.co.uk', country: 'GB', device: 'mobile', n: 10 },
      { event: 'click', slug: 'gousto', page: '/gousto/', ref: '', country: 'GB', device: 'mobile', n: 3 },
    ];
    const report = formatReport(summarise(rows, [{ slug: 'gousto', name: 'Gousto', iGet: { headline: '£20' } }]), {
      days: 30,
      conversion: 0.1,
    });
    assert.match(report, /last 30 days/i);
    assert.match(report, /Views\s+10/);
    assert.match(report, /Gousto\s+10\s+3\s+0\s+30%\s+£20\s+£6/);
    assert.match(report, /google\.co\.uk\s+10/);
    assert.match(report, /10% of clicks/);
  });
});
