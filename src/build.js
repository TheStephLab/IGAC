import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { getConfig } from './config.js';
import { readableTextColor } from './lib/color.js';
import { minifyCss, minifyHtml } from './lib/minify.js';
import { isNearMatch, normaliseSearch, scoreSearch } from './lib/search.js';
import { buildSitemap, cspHash } from './lib/seo.js';
import { absoluteUrl, sitePath } from './lib/url.js';
import { assertValidHubs, assertValidReferrals } from './lib/validate.js';
import { referrals as defaultReferrals, site as defaultSite } from './referrals.js';
import { brandClass } from './templates/components.js';
import { initials, markSvg, ogImageSvg } from './templates/images.js';
import { layout } from './templates/layout.js';
import {
  catalogue,
  changesFeed,
  changesPage,
  comparisonPage,
  homePage,
  hubPage,
  notFoundPage,
  privacyPage,
  referralPage,
} from './templates/pages.js';

const SRC = path.dirname(fileURLToPath(import.meta.url));
const LOGO_DIR = path.join(SRC, 'assets/logos');
const LOGO_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml' };
/** Rendered widths for raster logos: 48px card tiles at 2x, 72px hero tiles at 2x (and QR/JSON-LD). */
const LOGO_WIDTHS = [96, 144];
const FONT = { source: 'assets/fonts/young-serif.woff2', path: 'fonts/young-serif.woff2' };
const CACHE_PREFIX = 'igac-';
const SEARCH_LIB_MARKER = '/* @search-lib';

/**
 * Square brand logos live at src/assets/logos/<slug>.(png|jpg|svg); referrals without one fall back to initials.
 * Raster logos are re-encoded as small WebP renditions; the source bytes are kept for OG images.
 */
const loadLogos = async (referrals) => {
  const entries = await readdir(LOGO_DIR).catch(() => []);
  const logos = new Map();
  for (const r of referrals) {
    const file = entries.find((f) => path.parse(f).name === r.slug && LOGO_TYPES[path.extname(f).toLowerCase()]);
    if (!file) {
      console.warn(`No logo for "${r.slug}" in src/assets/logos/ – using initials.`);
      continue;
    }
    const data = await readFile(path.join(LOGO_DIR, file));
    const type = LOGO_TYPES[path.extname(file).toLowerCase()];
    if (type === 'image/svg+xml') {
      logos.set(r.slug, { path: `logos/${file}`, data, type, outputs: [[`logos/${file}`, data]] });
      continue;
    }
    const outputs = await Promise.all(
      LOGO_WIDTHS.map(async (w) => [
        `logos/${r.slug}-${w}.webp`,
        await sharp(data).resize(w, w, { fit: 'cover' }).webp({ quality: 82, effort: 6 }).toBuffer(),
      ]),
    );
    const set = outputs.map(([p], i) => [p, LOGO_WIDTHS[i]]);
    logos.set(r.slug, { path: set.at(-1)[0], set, data, type, outputs });
  }
  return logos;
};

const renderPng = (svg, width) =>
  new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: true } }).render().asPng();

const buildAssets = async (config, referrals) => {
  const [baseCss, clientJs] = await Promise.all([
    readFile(path.join(SRC, 'assets/styles.css'), 'utf8'),
    readFile(path.join(SRC, 'assets/client.js'), 'utf8'),
  ]);
  const brandCss = referrals
    .map((r) => `.${brandClass(r)}{--brand:${r.brandColor};--on-brand:${readableTextColor(r.brandColor)}}`)
    .join('');
  // The font URL must carry the base path (project sites live under /<repo>/).
  const css = minifyCss(baseCss.replaceAll('__BASE__', config.basePath)) + brandCss;
  const searchLib = [normaliseSearch, isNearMatch, scoreSearch].map(String).join('\n');
  if (!clientJs.includes(SEARCH_LIB_MARKER)) throw new Error(`client.js is missing the ${SEARCH_LIB_MARKER} marker`);
  // Pre-apply the HTML minifier's line trimming so the hashed script is byte-identical to what ships.
  const js = minifyHtml(clientJs.replace(/\/\* @search-lib\b.*?\*\//, () => searchLib));
  const speculation = JSON.stringify({
    prerender: [{ where: { href_matches: `${config.basePath}*` }, eagerness: 'moderate' }],
  });
  // Hash-based CSP: only the exact inline style/scripts shipped here may run.
  const csp = [
    "default-src 'self'",
    `script-src 'self' ${cspHash(THEME_BOOT)} ${cspHash(js)} ${cspHash(speculation)}`,
    `style-src ${cspHash(css)}`,
    "img-src 'self' data:",
    "worker-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'",
  ].join('; ');
  return { css, js, speculation, csp, themeBoot: THEME_BOOT, font: FONT.path };
};

const outputFileFor = (pagePath) => (pagePath.endsWith('.html') ? pagePath : path.posix.join(pagePath, 'index.html'));

/**
 * Logos, QR codes and social cards stay out of Google Images; every page is crawlable except the private
 * stats dashboard (which Cloudflare Access protects anyway — robots.txt is advisory and public).
 */
export const robotsTxt = ({ basePath, siteUrl }) => `User-agent: Googlebot-Image
Disallow: ${basePath}

User-agent: *
Disallow: ${basePath}stats/

Sitemap: ${absoluteUrl(siteUrl, 'sitemap.xml')}
`;

/** Offers taken off the site → the hub they lived in. Their old URLs 301 there, so existing links and rankings carry over. */
export const RETIRED_OFFERS = { airbnb: 'sell-and-earn/' };

/** Cloudflare static-asset redirects (`_redirects`), applied before any file is served. */
export const redirectsFile = (basePath, retired = RETIRED_OFFERS) =>
  Object.entries(retired)
    .map(([slug, target]) => `${basePath}${slug}/* ${basePath}${target} 301\n${basePath}${slug} ${basePath}${target} 301\n`)
    .join('');

/** Runs before first paint so a saved light/dark choice never flashes the system theme. Hashed into the CSP. */
const THEME_BOOT =
  "try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}";

/**
 * Cloudflare static-asset response headers. HTML keeps the default revalidating cache so offer changes show at once;
 * logos, fonts and images keep stable (unhashed) names, so they get a week plus background revalidation, not "immutable".
 * The CSP here only carries header-only directives; the hash-based policy lives in each page's <meta>.
 */
export const headersFile = (basePath) => {
  const rule = (pattern, headers) => [`${basePath}${pattern}`, ...headers.map((h) => `  ${h}`)].join('\n');
  const longCache = 'Cache-Control: public, max-age=604800, stale-while-revalidate=2592000';
  return `${[
    rule('*', [
      'Strict-Transport-Security: max-age=31536000',
      'X-Content-Type-Options: nosniff',
      'Referrer-Policy: strict-origin-when-cross-origin',
      'Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()',
      "Content-Security-Policy: frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'",
      'X-Frame-Options: DENY',
      'Cross-Origin-Opener-Policy: same-origin',
    ]),
    rule('sw.js', ['Cache-Control: no-cache']),
    ...['fonts/*', 'logos/*', 'icons/*', 'og/*'].map((p) => rule(p, [longCache])),
  ].join('\n')}\n`;
};

const manifest = (config) => ({
  name: config.name,
  short_name: config.shortName,
  description: config.tagline,
  lang: config.locale,
  start_url: config.basePath,
  scope: config.basePath,
  display: 'standalone',
  background_color: config.theme.light,
  theme_color: config.theme.accent,
  icons: [
    { src: sitePath(config.basePath, 'icons/icon-192.png'), sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: sitePath(config.basePath, 'icons/icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: sitePath(config.basePath, 'icons/icon-maskable-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
});

const offerLine = (config, r) =>
  `- [${r.name} referral ${r.code ? `code ${r.code}` : 'link'}](${absoluteUrl(config.siteUrl, `${r.slug}/`)}): You get ${r.youGet.headline}. I get ${r.iGet.headline}. Last checked ${r.lastChecked}; rewards last changed ${r.lastChanged ?? r.lastChecked}.`;

const llmsTxt = (config, cat) =>
  [
    `# ${config.name}`,
    '',
    `> ${config.tagline} Personal UK referral codes from ${config.author}; every offer states what the new customer gets and what the referrer gets. A daily check compares each offer with the provider's own pages.`,
    '',
    ...cat.hubs.flatMap((h) => [`## ${h.topic}`, '', `[${h.name} referral codes compared](${absoluteUrl(config.siteUrl, h.path)})`, '', ...h.offers.map((r) => offerLine(config, r)), '']),
    '## More',
    '',
    ...cat.comparisons.map((c) => `- [${c.name} referral bonus compared](${absoluteUrl(config.siteUrl, c.path)})`),
    `- [Reward change history](${absoluteUrl(config.siteUrl, 'changes/')}) (Atom feed: ${absoluteUrl(config.siteUrl, 'changes.xml')})`,
    '',
  ].join('\n');

/**
 * Builds the static site into `outDir`.
 * @returns {Promise<{ config: any, files: Map<string, Buffer | string> }>}
 */
export const build = async ({
  outDir = path.resolve(SRC, '../dist'),
  env = process.env,
  referrals: input = defaultReferrals,
  site = defaultSite,
} = {}) => {
  const config = getConfig(env);
  assertValidReferrals(input);
  assertValidHubs(site, input);
  const logos = await loadLogos(input);
  const referrals = input.map((r) => {
    const logo = logos.get(r.slug);
    return logo ? { ...r, logo: logo.path, logoSet: logo.set } : r;
  });
  const cat = catalogue(referrals, site);
  const assets = await buildAssets(config, referrals);
  const files = new Map();
  for (const logo of logos.values()) for (const [name, data] of logo.outputs) files.set(name, data);
  files.set(FONT.path, await readFile(path.join(SRC, FONT.source)));

  const pages = [
    homePage(config, cat),
    ...cat.hubs.map((h) => hubPage(config, cat, h)),
    ...cat.comparisons.map((c) => comparisonPage(config, cat, c)),
    ...referrals.map((r) => referralPage(config, cat, r)),
    changesPage(config, cat),
    privacyPage(config, cat),
    notFoundPage(config, cat),
  ];
  const topics = [...cat.hubs, ...cat.comparisons].map(({ name, path: p }) => ({ name, path: p }));
  for (const page of pages) {
    files.set(outputFileFor(page.path), minifyHtml(layout({ config, assets, page, topics }).toString()));
  }

  for (const page of pages.filter((p) => p.og)) {
    const r = page.og.referral;
    const logo = r && logos.get(r.slug);
    const svg = ogImageSvg({
      kicker: page.og.kicker,
      title: page.og.title,
      subtitle: page.og.subtitle,
      brand: r?.brandColor ?? config.theme.accent,
      onBrand: r ? readableTextColor(r.brandColor) : '#ffffff',
      badge: r ? initials(r.name) : '',
      logo: logo && `data:${logo.type};base64,${logo.data.toString('base64')}`,
      siteName: config.name,
    });
    files.set(page.ogImage, renderPng(svg, 1200));
  }

  files.set('favicon.svg', markSvg({ title: config.name }));
  files.set('icons/favicon-32.png', renderPng(markSvg(), 32));
  files.set('icons/icon-192.png', renderPng(markSvg(), 192));
  files.set('icons/icon-512.png', renderPng(markSvg(), 512));
  files.set('icons/icon-maskable-512.png', renderPng(markSvg({ fullBleed: true, scale: 0.6 }), 512));
  files.set('icons/apple-touch-icon.png', renderPng(markSvg({ fullBleed: true, scale: 0.8 }), 180));
  files.set('manifest.webmanifest', JSON.stringify(manifest(config)));

  const indexable = pages.filter((p) => p.lastmod);
  files.set('sitemap.xml', buildSitemap(indexable.map((p) => ({ loc: absoluteUrl(config.siteUrl, p.path), lastmod: p.lastmod }))));
  files.set('changes.xml', changesFeed(config, cat));
  files.set('robots.txt', robotsTxt(config));
  files.set('llms.txt', llmsTxt(config, cat));
  files.set('_headers', headersFile(config.basePath));
  files.set('_redirects', redirectsFile(config.basePath));

  const version = createHash('sha256');
  for (const [name, content] of [...files].sort(([a], [b]) => a.localeCompare(b))) version.update(name).update(content);
  // Install only the app shell; every other page is cached the first time it is visited.
  const precache = [
    sitePath(config.basePath, ''),
    ...['favicon.svg', 'icons/favicon-32.png', 'icons/icon-192.png', 'manifest.webmanifest'].map((f) => sitePath(config.basePath, f)),
  ];
  // Nice-to-have offline extras, skipped when the visitor has Save-Data on.
  const optional = [FONT.path, ...[...logos.values()].flatMap((l) => (l.set ? [l.set[0][0], l.path] : [l.path]))].map((f) =>
    sitePath(config.basePath, f),
  );
  const swTemplate = await readFile(path.join(SRC, 'assets/sw.js'), 'utf8');
  files.set(
    'sw.js',
    swTemplate
      .replace('__PREFIX__', CACHE_PREFIX)
      .replace('__VERSION__', version.digest('hex').slice(0, 12))
      .replace('__PRECACHE__', JSON.stringify(precache))
      .replace('__OPTIONAL__', JSON.stringify(optional))
      .replace('__OFFLINE__', sitePath(config.basePath, '')),
  );

  await rm(outDir, { recursive: true, force: true });
  for (const [name, content] of files) {
    const target = path.join(outDir, name);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
  }
  return { config, files };
};
