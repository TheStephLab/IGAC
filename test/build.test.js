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
import { referrals, site } from '../src/referrals.js';
import { DESCRIPTION_MAX, PRIVACY_UPDATED, TITLE_MAX } from '../src/templates/pages.js';

const SITE_URL = 'https://thestephlab.github.io/IGAC/';
const BASE = '/IGAC/';

let outDir;
let files;
const hubPaths = [...site.hubs, ...site.comparisons].map((h) => `${h.slug}/index.html`);
const pagePaths = [
  'index.html',
  ...hubPaths,
  ...referrals.map((r) => `${r.slug}/index.html`),
  'changes/index.html',
  'privacy/index.html',
  '404.html',
];
const page = (name) => files.get(name);
const decode = (s) => s.replace(/&(amp|lt|gt|quot|#39);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e]);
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
      ...hubPaths.map((p) => `og/${p.split('/')[0]}.png`),
      'og/home.png',
      'sitemap.xml',
      'changes.xml',
      'fonts/young-serif.woff2',
      'robots.txt',
      'manifest.webmanifest',
      'sw.js',
      'llms.txt',
      'favicon.svg',
      '_headers',
      'icons/apple-touch-icon.png',
      'icons/icon-maskable-512.png',
    ];
    for (const file of expected) assert.ok(existsSync(path.join(outDir, file)), file);
  });

  it('gives each indexable page a unique title, description, canonical and h1', () => {
    const seen = { title: new Set(), description: new Set() };
    for (const name of pagePaths.filter((p) => p !== '404.html')) {
      const doc = page(name);
      const title = decode(doc.match(/<title>(.*?)<\/title>/)[1]);
      const description = decode(doc.match(/<meta name="description" content="(.*?)">/)[1]);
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
      if (['privacy/index.html', 'changes/index.html'].includes(name)) continue;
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

  it('keeps images out of Google Images and the private stats dashboard out of every crawler', async () => {
    const robots = await readFile(path.join(outDir, 'robots.txt'), 'utf8');
    const groups = Object.fromEntries(
      robots.split(/\n\s*\n/).filter((g) => g.includes('User-agent:')).map((g) => {
        const lines = g.split('\n').filter((l) => l && !l.startsWith('#'));
        return [lines[0].replace('User-agent:', '').trim(), lines.slice(1)];
      }),
    );
    assert.deepEqual(groups['Googlebot-Image'], [`Disallow: ${BASE}`]);
    assert.deepEqual(groups['*'], [`Disallow: ${BASE}stats/`]);
    assert.ok(robots.includes(`Sitemap: ${SITE_URL}sitemap.xml`));
  });

  it('permanently redirects retired offers to their hub without shadowing a live page', async () => {
    const rules = (await readFile(path.join(outDir, '_redirects'), 'utf8')).trim().split('\n').map((l) => l.split(' '));
    assert.ok(rules.some(([from, to, code]) => from === `${BASE}airbnb/*` && to === `${BASE}sell-and-earn/` && code === '301'));
    const live = new Set(referrals.map((r) => r.slug));
    for (const [from, to] of rules) {
      assert.ok(!live.has(from.slice(BASE.length).split('/')[0]), `${from} is a live offer`);
      assert.ok(existsSync(path.join(outDir, to.slice(BASE.length), 'index.html')), `${to} exists`);
    }
  });

  it('offers a light / dark / system theme switch that defaults to the system setting', async () => {
    const css = await readFile(path.join(process.cwd(), 'src/assets/styles.css'), 'utf8');
    const block = (selector) => css.slice(css.indexOf(selector)).match(/\{([^}]*)\}/)[1].replace(/\s+/g, ' ').trim();
    assert.equal(block(':root:not([data-theme="light"])'), block(':root[data-theme="dark"]'), 'dark token blocks have drifted');
    for (const name of pagePaths) {
      const doc = page(name);
      const control = doc.match(/<fieldset class="theme-switch"[^>]*>(.*?)<\/fieldset>/s);
      assert.ok(control, `${name} has no theme switch`);
      assert.ok(/data-enhance hidden/.test(control[0]), `${name} theme switch must stay hidden until JS runs`);
      const options = [...control[1].matchAll(/<input type="radio" name="theme" value="(\w+)"( checked)?>/g)];
      assert.deepEqual(options.map((o) => o[1]), ['system', 'light', 'dark']);
      assert.deepEqual(options.filter((o) => o[2]).map((o) => o[1]), ['system']);
      // The saved choice must be applied in <head>, before the first paint, to avoid a flash of the wrong theme.
      const head = doc.slice(0, doc.indexOf('<style>'));
      assert.match(head, /<script>[^<]*localStorage[^<]*dataset\.theme[^<]*<\/script>/, `${name} theme boot script`);
    }
  });

  it('collapses the main nav and theme switch into a native popover menu', () => {
    for (const name of pagePaths) {
      const header = page(name).match(/<header class="site-header">.*?<\/header>/s)?.[0];
      assert.ok(header, `${name} header`);
      const menu = header.match(/<div class="site-menu" id="(\w[\w-]*)" popover>(.*)<\/div>\s*<\/div>\s*<\/header>/s);
      assert.ok(menu, `${name} popover menu`);
      assert.ok(header.includes(`popovertarget="${menu[1]}"`), `${name} menu button targets the popover`);
      assert.match(menu[2], /<nav class="nav" aria-label="Main">/, `${name} main nav is in the menu`);
      assert.match(menu[2], /<fieldset class="theme-switch"/, `${name} theme switch is in the menu`);
    }
  });

  it('lists every indexable page in the sitemap with lastmod', async () => {
    const xml = await readFile(path.join(outDir, 'sitemap.xml'), 'utf8');
    assert.ok(xml.includes(`<loc>${SITE_URL}</loc>`));
    for (const r of referrals) assert.ok(xml.includes(`<loc>${SITE_URL}${r.slug}/</loc><lastmod>${r.lastChanged}</lastmod>`), r.slug);
    for (const p of [...hubPaths, 'changes/index.html']) assert.ok(xml.includes(`<loc>${SITE_URL}${p.replace('index.html', '')}</loc>`), p);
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
    const optional = JSON.parse(sw.match(/const OPTIONAL = (\[.*?\]);/)[1]);
    for (const href of [...precache, ...optional]) assert.ok(existsSync(fileForHref(href)), `precache ${href}`);
    assert.ok(!precache.some((href) => href.includes('/logos/')), 'logos are optional, not part of the shell');
    assert.match(sw, /saveData/);
  });

  it('shows each brand logo on its page, its home card and in its JSON-LD, and caches it for offline', async () => {
    const sw = await readFile(path.join(outDir, 'sw.js'), 'utf8');
    for (const r of referrals) {
      const tag = new RegExp(
        `<img class="mono( mono-lg)? logo" src="(${BASE}logos/${r.slug}(?:-\\d+\\.webp|\\.svg))"(?: srcset="([^"]+)" sizes="(\\d+)px")? alt="" width="(\\d+)" height="\\5"`,
      );
      const hero = page(`${r.slug}/index.html`).match(tag);
      assert.ok(hero?.[1] && hero[5] === '72', `${r.slug} hero logo`);
      const card = page('index.html').match(tag);
      assert.ok(card && !card[1] && card[5] === '48', `${r.slug} home card logo`);
      for (const m of [hero, card]) {
        const srcs = [m[2], ...(m[3]?.split(', ').map((s) => s.split(' ')[0]) ?? [])];
        for (const src of srcs) assert.ok(existsSync(fileForHref(src)), `${src} exists`);
        if (m[3]) assert.equal(m[4], m[5], `${r.slug} sizes matches the rendered width`);
      }
      assert.ok(page(`${r.slug}/index.html`).includes(`"logo":"${SITE_URL}${hero[2].slice(BASE.length)}"`), `${r.slug} JSON-LD logo`);
      assert.ok(sw.includes(`"${hero[2]}"`) && sw.includes(`"${card[2]}"`), `${r.slug} logos cached`);
    }
    assert.ok(!page('index.html').includes('<span class="mono'), 'no initials fallback when every logo exists');
    const raster = [...files.keys()].filter((f) => f.startsWith('logos/') && !f.endsWith('.svg'));
    assert.ok(raster.length > 0 && raster.every((f) => /-(96|144)\.webp$/.test(f)), 'raster logos ship as WebP renditions');
  });

  it('falls back to initials for a referral without a logo', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'igac-nologo-'));
    try {
      const custom = [{ ...referrals[0], slug: 'acme-widgets', name: 'Acme Widgets' }];
      const customSite = { hubs: [{ ...site.hubs[0], categories: [custom[0].category] }], comparisons: [] };
      const { files: out } = await build({ outDir: dir, env: { SITE_URL }, referrals: custom, site: customSite });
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
      assert.match(svg, new RegExp(`aria-label="QR code for the ${r.name.replaceAll('&', '&amp;')} referral link"`));
      const logoHref = svg.match(/<image href="([^"]+)"/)[1];
      assert.ok(existsSync(fileForHref(logoHref)), `${r.slug} QR logo exists`);
      const logo = logoHref.slice(BASE.length);
      const mime = logo.endsWith('.webp') ? 'image/webp' : logo.endsWith('.svg') ? 'image/svg+xml' : 'image/png';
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

  it('writes Cloudflare headers scoped to the base path', () => {
    const headers = page('_headers');
    assert.match(headers, new RegExp(`^${BASE}\\*\\n  Strict-Transport-Security: max-age=31536000\\n`));
    assert.match(headers, /X-Content-Type-Options: nosniff/);
    assert.match(headers, /Content-Security-Policy: frame-ancestors 'none'/);
    assert.match(headers, new RegExp(`^${BASE}sw\\.js\\n  Cache-Control: no-cache$`, 'm'));
    for (const dir of ['fonts', 'logos', 'icons', 'og']) {
      assert.match(headers, new RegExp(`^${BASE}${dir}/\\*\\n  Cache-Control: public, max-age=604800, stale-while-revalidate=2592000$`, 'm'), dir);
    }
    assert.ok(!/immutable/.test(headers), 'unhashed file names must not be cached as immutable');
    // Cloudflare limits: 100 rules, 2,000 characters per line.
    assert.ok(headers.split('\n').every((line) => line.length <= 2000));
  });

  it('tags every offer button and copy button with its offer for click counting', () => {
    for (const name of pagePaths) {
      for (const [tag] of page(name).matchAll(/<a class="btn btn-primary[^>]*rel="sponsored[^>]*>|<button[^>]*data-copy=[^>]*>/g)) {
        assert.match(tag, /data-offer="[a-z0-9-]+"/, `${name}: ${tag}`);
      }
    }
    assert.ok(page('gousto/index.html').includes('data-offer="gousto"'));
  });

  it('leaves the analytics beacon off unless ANALYTICS=1', async () => {
    assert.ok(!page('index.html').includes('data-beacon'));
    const dir = await mkdtemp(path.join(tmpdir(), 'igac-analytics-'));
    try {
      const { files: live } = await build({ outDir: dir, env: { SITE_URL: 'https://igac.example.workers.dev/', ANALYTICS: '1' } });
      assert.match(live.get('index.html'), /<html [^>]*data-beacon="\/e"/);
      assert.match(live.get('_headers'), /^\/\*\n/);
      assert.ok(!existsSync(path.join(dir, 'CNAME')) && !existsSync(path.join(dir, '.nojekyll')));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('search', () => {
  const searchItems = (name) =>
    [...page(name).matchAll(/<li data-name="([^"]+)" data-terms="([^"]+)">/g)].map(([, n, terms]) => ({ name: n.replaceAll('&amp;', '&'), terms }));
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
    assert.equal(find('wine')[0], 'Naked Wines');
    assert.deepEqual(find('cashback').slice(0, 2).sort(), ['Quidco', 'TopCashback']);
    assert.ok(find('£50').includes('Octopus Energy') && find('£50').includes('Motorway'));
    assert.equal(find('referral code').length, referrals.length);
    assert.deepEqual(find('xylophone'), []);
  });

  it('inlines the search library into the shipped client script', () => {
    const script = [...page('index.html').matchAll(/<script>(.*?)<\/script>/gs)].at(-1)[1];
    for (const fn of ['normaliseSearch', 'isNearMatch', 'scoreSearch']) assert.ok(script.includes(`function ${fn}(`), fn);
    assert.ok(!script.includes('@search-lib'));
  });

  it('does not advertise the retired sitelinks SearchAction', () => {
    const graph = JSON.parse(page('index.html').match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
    assert.ok(!graph.some((n) => n.potentialAction), 'Google no longer shows the sitelinks search box');
  });
});

describe('topic hubs and comparisons', () => {
  const linksIn = (doc, selector) => [...doc.matchAll(new RegExp(`${selector}.*?</(?:table|ul)>`, 'gs'))].join('');

  it('lists every offer in exactly one topic hub', () => {
    const counts = new Map(referrals.map((r) => [r.slug, 0]));
    for (const hub of site.hubs) {
      const table = linksIn(page(`${hub.slug}/index.html`), '<table class="compare">');
      for (const r of referrals) if (table.includes(`href="${BASE}${r.slug}/"`)) counts.set(r.slug, counts.get(r.slug) + 1);
    }
    for (const [slug, n] of counts) assert.equal(n, 1, `${slug} appears in ${n} hubs`);
  });

  it('links hubs from the home page and every footer, and puts each offer under its hub in the breadcrumbs', () => {
    for (const hub of site.hubs) {
      assert.ok(page('index.html').includes(`<nav class="topics"`) && page('index.html').includes(`href="${BASE}${hub.slug}/"`), hub.slug);
      for (const name of pagePaths) assert.ok(page(name).match(/<nav aria-label="Topics">.*?<\/nav>/s)?.[0].includes(`href="${BASE}${hub.slug}/"`), `${name} footer → ${hub.slug}`);
    }
    for (const r of referrals) {
      const hub = site.hubs.find((h) => h.categories.includes(r.category));
      const crumbs = page(`${r.slug}/index.html`).match(/<nav class="crumbs".*?<\/nav>/s)[0];
      assert.ok(crumbs.includes(`href="${BASE}${hub.slug}/"`), `${r.slug} breadcrumb hub`);
    }
  });

  it('compares both offers side by side with a CTA for each', () => {
    for (const c of site.comparisons) {
      const doc = page(`${c.slug}/index.html`);
      const table = doc.match(/<table class="compare compare-vs">.*?<\/table>/s)[0];
      for (const slug of c.offers) {
        const r = referrals.find((x) => x.slug === slug);
        assert.ok(table.includes(r.youGet.headline) && table.includes(r.iGet.headline), `${c.slug} shows ${slug} rewards`);
        assert.ok(table.includes(`href="${r.url.replaceAll('&', '&amp;')}" rel="sponsored noopener"`), `${c.slug} ${slug} CTA`);
      }
    }
  });
});

describe('reward changes', () => {
  const changed = referrals.filter((r) => (r.history ?? []).length > 1);

  it('publishes an Atom feed of reward changes, linked from every page', async () => {
    const xml = await readFile(path.join(outDir, 'changes.xml'), 'utf8');
    assert.match(xml, /^<\?xml version="1\.0" encoding="utf-8"\?>\s*<feed xmlns="http:\/\/www\.w3\.org\/2005\/Atom">/i);
    assert.ok(xml.includes(`<link rel="self" type="application/atom+xml" href="${SITE_URL}changes.xml"/>`));
    const ids = [...xml.matchAll(/<id>(.*?)<\/id>/g)].map(([, id]) => id);
    assert.equal(new Set(ids).size, ids.length, 'entry ids are unique');
    assert.ok(changed.length > 0, 'fixture data includes at least one change');
    for (const r of changed) assert.ok(xml.includes(`${SITE_URL}${r.slug}/`), `${r.slug} change in feed`);
    for (const name of pagePaths) assert.ok(page(name).includes(`type="application/atom+xml"`), `${name} feed autodiscovery`);
  });

  it('shows each change with the old reward struck through, on the changes page and the home page', () => {
    const home = page('index.html');
    assert.equal(home.match(/<li class="change brand-/g)?.length, Math.min(4, changed.length), 'home shows the four latest changes');
    for (const name of ['changes/index.html', 'index.html']) {
      for (const r of changed) {
        const item = page(name).match(new RegExp(`<li class="change brand-${r.slug}">.*?</li>`, 's'))?.[0];
        if (name === 'index.html' && !item) continue;
        assert.ok(item, `${name} lists the ${r.slug} change`);
        const [, previous] = r.history;
        const old = previous.youGet !== r.youGet.headline ? previous.youGet : previous.iGet;
        assert.ok(item.includes(`<s>${old.replaceAll('&', '&amp;')}</s>`), `${name} strikes through the old ${r.slug} reward`);
      }
    }
  });

  it('gives every offer page a dated reward history and trust line', () => {
    for (const r of referrals) {
      const doc = page(`${r.slug}/index.html`);
      const timeline = doc.match(/<ol class="timeline">.*?<\/ol>/s)?.[0];
      assert.equal(timeline?.match(/<li>/g).length, r.history.length, `${r.slug} timeline`);
      assert.ok(doc.includes(`rewards last changed <time datetime="${r.lastChanged}">`), `${r.slug} trust line`);
    }
  });
});

describe('offer page layout', () => {
  it('keeps the CTA inside the receipt and adds a hidden-by-default sticky CTA', () => {
    for (const r of referrals) {
      const doc = page(`${r.slug}/index.html`);
      const receipt = doc.match(/<section class="receipt".*?<\/section>/s)?.[0];
      assert.ok(receipt?.includes(`href="${r.url.replaceAll('&', '&amp;')}" rel="sponsored noopener" data-offer="${r.slug}" data-cta`), `${r.slug} receipt CTA`);
      assert.match(doc, /<div class="sticky-cta brand-[a-z-]+" data-sticky-cta hidden>/);
    }
  });

  it('preloads the self-hosted display font', () => {
    for (const name of pagePaths) {
      assert.ok(page(name).includes(`<link rel="preload" href="${BASE}fonts/young-serif.woff2" as="font" type="font/woff2" crossorigin>`), name);
    }
    assert.match(page('index.html').match(/<style>(.*?)<\/style>/s)[1], new RegExp(`url\\("${BASE}fonts/young-serif\\.woff2"\\)`));
  });
});