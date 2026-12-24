import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { contrastRatio, hexToRgb, readableTextColor } from '../src/lib/color.js';
import { html, raw } from '../src/lib/html.js';
import { minifyCss, minifyHtml } from '../src/lib/minify.js';
import { qrInk, qrMatrix } from '../src/lib/qr.js';
import { isNearMatch, normaliseSearch, scoreSearch } from '../src/lib/search.js';
import { buildAtomFeed, buildSitemap, cspHash, firstClause, firstThatFits, fitSentences, serializeJsonLd, titleCase, truncate, wrapText } from '../src/lib/seo.js';
import { absoluteUrl, normaliseSiteUrl, sitePath } from '../src/lib/url.js';
import { findHubProblems, findReferralProblems } from '../src/lib/validate.js';
import { referrals, site } from '../src/referrals.js';
import { listNames } from '../src/templates/pages.js';
import wwwRedirect, { canonicalUrl } from '../src/www-redirect.js';

describe('www redirect', () => {
  it('sends any www or http URL to the https apex, keeping path and query', async () => {
    assert.equal(canonicalUrl('http://www.igac.co.uk/gousto/?utm_source=x#top'), 'https://igac.co.uk/gousto/?utm_source=x#top');
    assert.equal(canonicalUrl('https://www.igac.co.uk'), 'https://igac.co.uk/');
    const response = await wwwRedirect.fetch(new Request('https://www.igac.co.uk/monzo/'));
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('Location'), 'https://igac.co.uk/monzo/');
  });
});

describe('html', () => {
  it('escapes interpolations but not raw() or nested html', () => {
    const evil = '<img src=x onerror="alert(1)">';
    const out = html`<p title="${evil}">${evil}${raw('<b>ok</b>')}${html`<i>${'&'}</i>`}</p>`.toString();
    assert.equal(
      out,
      '<p title="&lt;img src=x onerror=&quot;alert(1)&quot;&gt;">&lt;img src=x onerror=&quot;alert(1)&quot;&gt;<b>ok</b><i>&amp;</i></p>',
    );
  });

  it('flattens arrays and drops false/null/undefined', () => {
    assert.equal(html`${['a', html`<br>`, null, false, undefined, 0]}`.toString(), 'a<br>0');
  });
});

describe('url', () => {
  it('normalises site URLs to a trailing slash without query or hash', () => {
    assert.equal(normaliseSiteUrl('https://thestephlab.github.io/IGAC?x=1#y'), 'https://thestephlab.github.io/IGAC/');
    assert.equal(normaliseSiteUrl('https://x.io/IGAC//'), 'https://x.io/IGAC/');
    assert.equal(normaliseSiteUrl('https://x.io'), 'https://x.io/');
    assert.throws(() => normaliseSiteUrl('ftp://example.com'));
  });

  it('resolves paths beneath a project sub-path', () => {
    assert.equal(absoluteUrl('https://x.io/IGAC/', '/gousto/'), 'https://x.io/IGAC/gousto/');
    assert.equal(absoluteUrl('https://x.io/IGAC/'), 'https://x.io/IGAC/');
    assert.equal(sitePath('/IGAC/', '/og/home.png'), '/IGAC/og/home.png');
  });
});

describe('color', () => {
  it('parses short and long hex', () => {
    assert.deepEqual(hexToRgb('#0f0'), { r: 0, g: 255, b: 0 });
    assert.deepEqual(hexToRgb('0d6b5c'), { r: 13, g: 107, b: 92 });
    assert.throws(() => hexToRgb('#12'));
  });

  it('computes WCAG contrast and picks a legible text colour', () => {
    assert.equal(contrastRatio('#000000', '#ffffff'), 21);
    assert.equal(readableTextColor('#ffffff'), '#111111');
    assert.equal(readableTextColor('#0d6b5c'), '#ffffff');
  });

  it('every brand gets text with at least 3:1 contrast (WCAG large text / UI)', () => {
    for (const r of referrals) {
      assert.ok(contrastRatio(r.brandColor, readableTextColor(r.brandColor)) >= 3, r.slug);
    }
  });
});

describe('seo', () => {
  it('serialises JSON-LD safely inside <script>', () => {
    const out = serializeJsonLd({ a: '</script><script>alert(1)</script>', b: '\u2028' });
    assert.ok(!out.includes('</script>'));
    assert.deepEqual(JSON.parse(out), { a: '</script><script>alert(1)</script>', b: '\u2028' });
  });

  it('builds an escaped sitemap', () => {
    const xml = buildSitemap([{ loc: 'https://x.io/?a=1&b=2', lastmod: '2026-01-02' }, { loc: 'https://x.io/y/' }]);
    assert.match(xml, /<loc>https:\/\/x\.io\/\?a=1&amp;b=2<\/loc><lastmod>2026-01-02<\/lastmod>/);
    assert.match(xml, /<url><loc>https:\/\/x\.io\/y\/<\/loc><\/url>/);
  });

  it('produces CSP sha256 sources', () => {
    assert.equal(cspHash(''), "'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='");
  });

  it('truncates at word boundaries', () => {
    assert.equal(truncate('short', 10), 'short');
    assert.equal(truncate('The quick brown fox jumps over the lazy dog', 20), 'The quick brown fox…');
    assert.equal(truncate('The quick brown foxes jump', 20), 'The quick brown…');
  });

  it('fits whole sentences, skipping ones that would overflow', () => {
    assert.equal(fitSentences(['One.', 'This sentence is far too long.', 'Two.'], 12), 'One. Two.');
    assert.equal(fitSentences(['A very long opening sentence'], 12), 'A very long…');
  });

  it('picks the first candidate that fits, else the shortest', () => {
    assert.equal(firstThatFits(['too long here', 'fits'], 5), 'fits');
    assert.equal(firstThatFits(['longest one', 'short one'], 3), 'short one');
  });

  it('title-cases hooks without mangling brands, small words or figures', () => {
    assert.equal(titleCase('65% off your first box + discounts on boxes 2–8'), '65% Off Your First Box + Discounts on Boxes 2–8');
    assert.equal(titleCase('up to £15 in Vinted vouchers'), 'Up to £15 in Vinted Vouchers');
    assert.equal(titleCase('£100 Amazon.co.uk gift card for an ISA'), '£100 Amazon.co.uk Gift Card for an ISA');
  });

  it('cuts a hook to its first clause', () => {
    assert.equal(firstClause('65% off your first box + discounts on boxes 2–8'), '65% off your first box');
    assert.equal(firstClause('Standard pricing — no extra discount'), 'Standard pricing');
    assert.equal(firstClause('£50 account credit'), '£50 account credit');
  });

  it('builds an escaped Atom feed dated by its newest entry', () => {
    const xml = buildAtomFeed({
      id: 'https://x.test/',
      title: 'Changes & updates',
      subtitle: 's',
      link: 'https://x.test/changes/',
      self: 'https://x.test/changes.xml',
      author: 'Me',
      entries: [
        { id: 'a', title: 'Old', link: 'https://x.test/a/', updated: '2026-01-01', summary: '<b>' },
        { id: 'b', title: 'New', link: 'https://x.test/b/', updated: '2026-02-01', summary: 'ok' },
      ],
    });
    assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<feed xmlns="http:\/\/www.w3.org\/2005\/Atom">/);
    assert.match(xml, /<title>Changes &amp; updates<\/title>/);
    assert.match(xml, /<\/author><entry>/);
    assert.ok(xml.includes('<updated>2026-02-01T00:00:00Z</updated><author>'));
    assert.ok(xml.includes('<summary>&lt;b&gt;</summary>'));
  });

  it('wraps text and caps the number of lines', () => {
    assert.deepEqual(wrapText('one two three four', 9), ['one two', 'three', 'four']);
    const capped = wrapText('one two three four five six', 9, 2);
    assert.equal(capped.length, 2);
    assert.ok(capped[1].endsWith('…'));
  });
});

describe('minify', () => {
  it('compacts CSS without breaking descendant pseudo-selectors', () => {
    assert.equal(minifyCss('/* c */ .a  :is(.b) > p ,\n .c { color : red ; margin: 0 ; }'), '.a :is(.b)>p,.c{color :red;margin:0}');
  });

  it('strips indentation and blank lines from HTML', () => {
    assert.equal(minifyHtml('  <p>\n\n    a b\n  </p>  \n'), '<p>\na b\n</p>');
  });
});

describe('referral data', () => {
  it('is valid', () => {
    assert.deepEqual(findReferralProblems(referrals), []);
  });

  it('reports problems for bad entries', () => {
    const bad = { ...referrals[0], slug: 'Bad Slug', url: 'http://insecure.example', code: '', faqs: [] };
    const problems = findReferralProblems([bad, referrals[0], referrals[0]]);
    assert.ok(problems.some((p) => p.includes('slug must be lowercase kebab-case')));
    assert.ok(problems.some((p) => p.includes('url must be an https URL')));
    assert.ok(problems.some((p) => p.includes('code must be a non-empty string')));
    assert.ok(problems.some((p) => p.includes('faqs must be')));
    assert.ok(problems.some((p) => p.includes('slug is duplicated')));
  });

  it('keeps history consistent with the live headlines', () => {
    const r = referrals[0];
    const stale = { ...r, history: [{ date: r.lastChecked, youGet: 'Old offer', iGet: r.iGet.headline }] };
    assert.ok(findReferralProblems([stale]).some((p) => p.includes('history[0] must match')));
    const unordered = { ...r, history: [r.history[0], { ...r.history[0], date: '2099-01-01' }] };
    assert.ok(findReferralProblems([unordered]).some((p) => p.includes('newest-first')));
    assert.ok(findReferralProblems([{ ...r, lastChanged: '2099-01-01' }]).some((p) => p.includes('after lastChecked')));
  });

  it('rejects vague reward wording so headlines always state the exact offer', () => {
    const r = referrals[0];
    const withHeadlines = (youGet, iGet, extra = {}) => ({
      ...r,
      ...extra,
      youGet: { ...r.youGet, headline: youGet },
      iGet: { ...r.iGet, headline: iGet },
      history: [{ date: r.lastChecked, youGet, iGet }],
    });
    for (const vague of ['Up to £50 cash', 'Gousto credit (around £20)', 'Discount on your first box', 'Roughly £5', 'Approx. 20% off', 'The same cash bonus as you']) {
      const problems = findReferralProblems([withHeadlines(vague, '£10 credit')]);
      assert.ok(problems.some((p) => p.includes('youGet.headline must state the exact offer')), vague);
    }
    assert.ok(
      findReferralProblems([withHeadlines('£10 off', '£10 credit', { tagline: 'Up to £10 off' })]).some((p) => p.includes('tagline must state the exact offer')),
    );
    assert.deepEqual(findReferralProblems([withHeadlines('50% off your first box', '£20 Gousto credit')]), []);
    assert.deepEqual(findReferralProblems([withHeadlines('Standard pricing — no extra discount', '20% of your first purchase as credit')]), []);
  });
});

describe('hub data', () => {
  it('is valid', () => {
    assert.deepEqual(findHubProblems(site, referrals), []);
  });

  it('gives every category exactly one hub and keeps page slugs unique', () => {
    const [first, ...rest] = site.hubs;
    const problems = findHubProblems(
      {
        hubs: [{ ...first, slug: 'privacy', categories: [...first.categories, rest[0].categories[0]] }, ...rest.slice(1), rest[0]],
        comparisons: [{ ...site.comparisons[0], slug: referrals[0].slug, offers: ['quidco', 'quidco'], hub: 'nope' }],
      },
      [...referrals, { ...referrals[0], slug: 'new-offer', category: 'Brand new category' }],
    );
    assert.ok(problems.some((p) => p.includes('"privacy" is already used')));
    assert.ok(problems.some((p) => p.includes(`category "${rest[0].categories[0]}" is already in hub`)));
    assert.ok(problems.some((p) => p.includes('"Brand new category" is not in any hub')));
    assert.ok(problems.some((p) => p.includes(`"${referrals[0].slug}" is already used`)));
    assert.ok(problems.some((p) => p.includes('two different referrals')));
    assert.ok(problems.some((p) => p.includes('unknown hub "nope"')));
  });
});

describe('listNames', () => {
  it('joins naturally and caps long lists', () => {
    assert.equal(listNames(['A']), 'A');
    assert.equal(listNames(['A', 'B', 'C']), 'A, B and C');
    assert.equal(listNames(['A', 'B', 'C', 'D'], 2), 'A, B and more');
  });
});

describe('search', () => {
  const offers = [
    { name: 'Octopus Energy', text: 'octopus energy energy £50 account credit switch electricity gas' },
    { name: 'Monzo', text: 'monzo banking a cash bonus current account bank' },
    { name: 'Motorway', text: 'motorway cars sell your car £50 amazon co uk gift card' },
  ];
  const results = (q) =>
    offers
      .map((o) => ({ name: o.name, score: scoreSearch(q, o.name, o.text) }))
      .filter((o) => o.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((o) => o.name);

  it('normalises case, accents, punctuation and currency', () => {
    assert.equal(normaliseSearch('  Café & Crème — £50!  '), 'cafe and creme £ 50');
    assert.equal(normaliseSearch(undefined), '');
  });

  it('matches word prefixes and requires every meaningful word', () => {
    assert.deepEqual(results('oct'), ['Octopus Energy']);
    assert.deepEqual(results('bank'), ['Monzo']);
    assert.deepEqual(results('sell car'), ['Motorway']);
    assert.deepEqual(results('sell bank'), []);
  });

  it('ranks name matches above description matches', () => {
    const text = 'other things mentioning monzo';
    assert.ok(scoreSearch('monzo', 'Monzo', 'monzo') > scoreSearch('monzo', 'Other', text));
  });

  it('shows everything for an empty query and ignores filler words', () => {
    assert.equal(results('').length, offers.length);
    assert.deepEqual(results('referral code for my car'), ['Motorway']);
    assert.deepEqual(results('£50'), ['Octopus Energy', 'Motorway']);
  });

  it('tolerates a single typo in longer words', () => {
    assert.ok(isNearMatch('octpus', 'octopus'));
    assert.ok(isNearMatch('mozno', 'monzo'));
    assert.ok(!isNearMatch('bank', 'banking'));
    assert.deepEqual(results('octpus'), ['Octopus Energy']);
    assert.deepEqual(results('electrcity'), ['Octopus Energy']);
    assert.deepEqual(results('zzz'), []);
  });

  it('is self-contained so it can be inlined into the client script', () => {
    const inlined = new Function(`${normaliseSearch}\n${isNearMatch}\n${scoreSearch}\nreturn scoreSearch;`)();
    assert.equal(inlined('octpus', 'Octopus Energy', 'octopus energy'), scoreSearch('octpus', 'Octopus Energy', 'octopus energy'));
  });
});
describe('qr', () => {
  it('darkens light brand colours until they scan on white, leaving dark ones alone', () => {
    for (const brand of ['#ffd600', '#5fd4bd', '#ff385c']) assert.ok(contrastRatio(qrInk(brand), '#ffffff') >= 7, brand);
    assert.equal(qrInk('#123456'), '#123456');
  });

  it('builds a square matrix with finder patterns and rejects non-ASCII payloads', () => {
    const m = qrMatrix('https://example.com/');
    assert.equal(m.length, m[0].length);
    assert.deepEqual(m[0].slice(0, 7), Array(7).fill(true));
    assert.throws(() => qrMatrix('https://example.com/ü'), /printable ASCII/);
  });
});