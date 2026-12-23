import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { contrastRatio, hexToRgb, readableTextColor } from '../src/lib/color.js';
import { html, raw } from '../src/lib/html.js';
import { minifyCss, minifyHtml } from '../src/lib/minify.js';
import { qrInk, qrMatrix } from '../src/lib/qr.js';
import { isNearMatch, normaliseSearch, scoreSearch } from '../src/lib/search.js';
import { buildSitemap, cspHash, firstThatFits, fitSentences, serializeJsonLd, truncate, wrapText } from '../src/lib/seo.js';
import { absoluteUrl, normaliseSiteUrl, sitePath } from '../src/lib/url.js';
import { findReferralProblems } from '../src/lib/validate.js';
import { referrals } from '../src/referrals.js';
import { listNames } from '../src/templates/pages.js';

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