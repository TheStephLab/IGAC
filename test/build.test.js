import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { Resvg } from '@resvg/resvg-js';
import jsQR from 'jsqr';
import { build } from '../src/build.js';
import { scoreSearch } from '../src/lib/search.js';
import { cspHash } from '../src/lib/seo.js';
import { referrals } from '../src/referrals.js';
import { DESCRIPTION_MAX, PRIVACY_UPDATED, TITLE_MAX } from '../src/templates/pages.js';

const SITE_URL = 'https://thestephlab.github.io/IGAC/';
const BASE = '/IGAC/';

let outDir;
let files;
const pagePaths = ['index.html', ...referrals.map((r) => `${r.slug}/index.html`), 'privacy/index.html', '404.html'];
const page = (name) => files.get(name);
const fileForHref = (href) => {
  const clean = href.split('#')[0];
  assert.ok(clean.startsWith(BASE), `internal link outside base path: ${href}`);
  const rel = clean.slice(BASE.length);
  return path.join(outDir, rel === '' || rel.endsWith('/') ? `${rel}index.html` : rel);
};

before(async () => {
  outDir = await mkdtemp(path.join(tmpdir(), 'igac-'));
  ({ files } = await build({ outDir, env: { SITE_URL, BUILD_DATE: '2026-12-24' } }));
});

after(() => rm(outDir, { recursive: true, force: true }));

describe('build output', () => {
  it('writes every page, image and support file', () => {
    const expected = [
      ...pagePaths,
      ...referrals.map((r) => `og/${r.slug}.png`),
      'og/home.png',
      'sitemap.xml',
      'robots.txt',
      'manifest.webmanifest',
      'sw.js',
      'llms.txt',
      'favicon.svg',
      '.nojekyll',
      'icons/apple-touch-icon.png',
      'icons/icon-maskable-512.png',
    ];
    for (const file of expected) assert.ok(existsSync(path.join(outDir, file)), file);
    assert.ok(!existsSync(path.join(outDir, 'CNAME')));
  });

  it('gives each indexable page a unique title, description, canonical and h1', () => {
    const seen = { title: new Set(), description: new Set() };
    for (const name of pagePaths.filter((p) => p !== '404.html')) {
      const doc = page(name);
      const title = doc.match(/<title>(.*?)<\/title>/)[1];
      const description = doc.match(/<meta name="description" content="(.*?)">/)[1];
      assert.ok(title.length <= TITLE_MAX, `${name} title is ${title.length} chars`);
      assert.ok(description.length >= 70 && description.length <= DESCRIPTION_MAX, `${name} description is ${description.length} chars`);
      assert.ok(!seen.title.has(title) && !seen.description.has(description), `${name} duplicates metadata`);
      seen.title.add(title);
      seen.description.add(description);
      const expectedCanonical = name === 'index.html' ? SITE_URL : `${SITE_URL}${name.replace('index.html', '')}`;
      assert.ok(doc.includes(`<link rel="canonical" href="${expectedCanonical}">`), `${name} canonical`);
      assert.equal(doc.match(/<h1[\s>]/g)?.length, 1, `${name} must have exactly one h1`);
      assert.ok(doc.includes(`<meta property="og:image" content="${SITE_URL}og/`));
    }
  });

  it('keeps the 404 page out of the index', () => {
    assert.match(page('404.html'), /<meta name="robots" content="noindex, follow">/);
    assert.ok(!page('404.html').includes('rel="canonical"'));
  });

  it('marks referral links as sponsored and points them at the real referral URLs', () => {
    for (const r of referrals) {
      const doc = page(`${r.slug}/index.html`);
      const escapedUrl = r.url.replaceAll('&', '&amp;');
      assert.ok(doc.includes(`href="${escapedUrl}"`), `${r.slug} link`);
      for (const [tag] of doc.matchAll(/<a [^>]*href="https?:\/\/[^"]+"[^>]*>/g)) {
        if (tag.includes(escapedUrl)) assert.match(tag, /rel="sponsored noopener"/);
      }
      if (r.code) assert.ok(doc.includes(`data-copy="${r.code}"`), `${r.slug} copy button`);
    }
  });

  it('only links to files that exist', () => {
    for (const name of pagePaths) {
      for (const [, href] of page(name).matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
        assert.ok(existsSync(fileForHref(href)), `${name} → ${href}`);
      }
    }
  });

  it('ships valid JSON-LD on every indexable page', () => {
    for (const name of pagePaths.filter((p) => p !== '404.html')) {
      const json = page(name).match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1];
      const data = JSON.parse(json);
      assert.equal(data['@context'], 'https://schema.org');
      if (name === 'privacy/index.html') continue;
      assert.ok(data['@graph'].some((node) => [node['@type']].flat().includes('FAQPage')), `${name} FAQPage`);
    }
  });

  it('has a CSP whose hashes match every inline style and script', () => {
    for (const name of pagePaths) {
      const doc = page(name);
      const csp = doc.match(/http-equiv="Content-Security-Policy" content="(.*?)"/)[1].replaceAll('&#39;', "'");
      assert.ok(!/style="/.test(doc), `${name} has an inline style attribute`);
      assert.ok(!/\son[a-z]+="/.test(doc), `${name} has an inline event handler`);
      const style = doc.match(/<style>(.*?)<\/style>/s)[1];
      assert.ok(csp.includes(`style-src ${cspHash(style)}`), `${name} style hash`);
      for (const [, type, body] of doc.matchAll(/<script(?: type="([^"]+)")?>(.*?)<\/script>/gs)) {
        if (type === 'application/ld+json') continue;
        assert.ok(csp.includes(cspHash(body)), `${name} script hash (${type ?? 'inline'})`);
      }
    }
  });

  it('lists every indexable page in the sitemap with lastmod', async () => {
    const xml = await readFile(path.join(outDir, 'sitemap.xml'), 'utf8');
    assert.ok(xml.includes(`<loc>${SITE_URL}</loc>`));
    for (const r of referrals) assert.ok(xml.includes(`<loc>${SITE_URL}${r.slug}/</loc><lastmod>${r.lastChecked}</lastmod>`));
    assert.ok(xml.includes(`<loc>${SITE_URL}privacy/</loc><lastmod>${PRIVACY_UPDATED}</lastmod>`));
    assert.ok(!xml.includes('404'));
  });

  it('scopes the manifest and service worker to the base path', async () => {
    const manifest = JSON.parse(await readFile(path.join(outDir, 'manifest.webmanifest'), 'utf8'));
    assert.equal(manifest.start_url, BASE);
    assert.equal(manifest.scope, BASE);
    const sw = await readFile(path.join(outDir, 'sw.js'), 'utf8');
    assert.ok(!sw.includes('__'), 'all placeholders replaced');
    const precache = JSON.parse(sw.match(/const PRECACHE = (\[.*?\]);/)[1]);
    for (const href of precache) assert.ok(existsSync(fileForHref(href)), `precache ${href}`);
  });

  it('shows each brand logo on its page, its home card and in its JSON-LD, and precaches it', async () => {
    const sw = await readFile(path.join(outDir, 'sw.js'), 'utf8');
    for (const r of referrals) {
      const tag = new RegExp(`<img class="mono( mono-lg)? logo" src="(${BASE}logos/${r.slug}\\.(?:png|jpg|svg))" alt="" width="(\\d+)" height="\\3"`);
      const hero = page(`${r.slug}/index.html`).match(tag);
      assert.ok(hero?.[1] && hero[3] === '72', `${r.slug} hero logo`);
      assert.ok(existsSync(fileForHref(hero[2])), `${hero[2]} exists`);
      assert.ok(page('index.html').match(tag)?.[2] === hero[2], `${r.slug} home card logo`);
      assert.ok(page(`${r.slug}/index.html`).includes(`"logo":"${SITE_URL}logos/${r.slug}.`), `${r.slug} JSON-LD logo`);
      assert.ok(sw.includes(`"${hero[2]}"`), `${r.slug} logo precached`);
    }
    assert.ok(!page('index.html').includes('<span class="mono'), 'no initials fallback when every logo exists');
  });

  it('falls back to initials for a referral without a logo', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'igac-nologo-'));
    try {
      const custom = [{ ...referrals[0], slug: 'acme-widgets', name: 'Acme Widgets' }];
      const { files: out } = await build({ outDir: dir, env: { SITE_URL }, referrals: custom });
      assert.ok(out.get('acme-widgets/index.html').includes('<span class="mono mono-lg" aria-hidden="true">AW</span>'));
      assert.ok(![...out.keys()].some((f) => f.startsWith('logos/')));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('puts a scannable, logo-badged QR code for the referral link on every offer page', () => {
    for (const r of referrals) {
      const svg = page(`${r.slug}/index.html`).match(/<figure class="qr">(<svg[^>]*role="img"[^>]*>.*?<\/svg>)/s)?.[1];
      assert.ok(svg, `${r.slug} QR code`);
      assert.match(svg, new RegExp(`aria-label="QR code for the ${r.name} referral link"`));
      const logoHref = svg.match(/<image href="([^"]+)"/)[1];
      assert.ok(existsSync(fileForHref(logoHref)), `${r.slug} QR logo exists`);
      const logo = logoHref.slice(BASE.length);
      const mime = logo.endsWith('.png') ? 'image/png' : logo.endsWith('.svg') ? 'image/svg+xml' : 'image/jpeg';
      // resvg can't fetch site URLs, so inline the shipped logo to scan exactly what visitors see.
      const scannable = svg.replace(logoHref, `data:${mime};base64,${files.get(logo).toString('base64')}`);
      const image = new Resvg(scannable, { fitTo: { mode: 'width', value: 320 } }).render();
      const decoded = jsQR(new Uint8ClampedArray(image.pixels), image.width, image.height);
      assert.equal(decoded?.data, r.url, `${r.slug} QR decodes to the referral URL`);
    }
  });

  it('links a privacy & cookie policy from every page footer', () => {
    for (const name of pagePaths) assert.ok(page(name).includes(`<a href="${BASE}privacy/">Privacy &amp; cookies</a>`), name);
    const privacy = page('privacy/index.html');
    assert.match(privacy, /<h1>Privacy &amp; cookies<\/h1>/);
    for (const r of referrals) assert.ok(privacy.includes(`href="${r.website}"`), `${r.slug} provider listed`);
  });

  it('writes a CNAME only when a custom domain is configured', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'igac-cname-'));
    try {
      await build({ outDir: dir, env: { SITE_URL: 'https://refer.example.com/', CNAME: 'refer.example.com' } });
      assert.equal(await readFile(path.join(dir, 'CNAME'), 'utf8'), 'refer.example.com\n');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('search', () => {
  const searchItems = (name) =>
    [...page(name).matchAll(/<li data-name="([^"]+)" data-terms="([^"]+)">/g)].map(([, n, terms]) => ({ name: n, terms }));
  const find = (q) =>
    searchItems('index.html')
      .map((item) => ({ name: item.name, score: scoreSearch(q, item.name, item.terms) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((r) => r.name);

  it('makes every offer searchable on the home and 404 pages only', () => {
    for (const name of ['index.html', '404.html']) {
      assert.deepEqual(searchItems(name).map((i) => i.name).sort(), referrals.map((r) => r.name).sort(), name);
      assert.match(page(name), /<search class="search" id="search" data-search-list="offer-list" hidden>/);
      assert.match(page(name), /<ul class="grid" id="offer-list">/);
    }
    assert.ok(!page(`${referrals[0].slug}/index.html`).includes('data-terms='), 'related cards stay lean');
  });

  it('finds the right offers for realistic queries', () => {
    assert.equal(find('vpn')[0], 'AirVPN');
    assert.equal(find('sell my car')[0], 'Motorway');
    assert.equal(find('dog food')[0], 'Butternut Box');
    assert.deepEqual(find('bank').slice(0, 2).sort(), ['Lloyds Bank', 'Monzo']);
    assert.equal(find('electricity')[0], 'Octopus Energy');
    assert.equal(find('clothes')[0], 'Vinted');
    assert.equal(find('recipe')[0], 'Gousto');
    assert.equal(find('STEPH45479462')[0], 'Gousto');
    assert.equal(find('isa')[0], 'AJ Bell');
    assert.equal(find('host my home')[0], 'Airbnb');
    assert.deepEqual(find('cashback').slice(0, 2).sort(), ['Quidco', 'TopCashback']);
    assert.ok(find('£50').includes('Octopus Energy') && find('£50').includes('Motorway'));
    assert.equal(find('referral code').length, referrals.length);
    assert.deepEqual(find('xylophone'), []);
  });

  it('inlines the search library into the shipped client script', () => {
    const script = page('index.html').match(/<script>(.*?)<\/script>/s)[1];
    for (const fn of ['normaliseSearch', 'isNearMatch', 'scoreSearch']) assert.ok(script.includes(`function ${fn}(`), fn);
    assert.ok(!script.includes('@search-lib'));
  });

  it('advertises a SearchAction from the homepage only', () => {
    const graph = (name) => JSON.parse(page(name).match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
    const action = graph('index.html').find((n) => n['@type'] === 'WebSite').potentialAction;
    assert.equal(action.target.urlTemplate, `${SITE_URL}?q={search_term_string}`);
    assert.ok(!graph(`${referrals[0].slug}/index.html`).find((n) => n['@type'] === 'WebSite').potentialAction);
  });
});