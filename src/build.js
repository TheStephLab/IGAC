import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { getConfig } from './config.js';
import { readableTextColor } from './lib/color.js';
import { minifyCss, minifyHtml } from './lib/minify.js';
import { isNearMatch, normaliseSearch, scoreSearch } from './lib/search.js';
import { buildSitemap, cspHash } from './lib/seo.js';
import { absoluteUrl, sitePath } from './lib/url.js';
import { assertValidReferrals } from './lib/validate.js';
import { referrals as defaultReferrals } from './referrals.js';
import { brandClass } from './templates/components.js';
import { initials, markSvg, ogImageSvg } from './templates/images.js';
import { layout } from './templates/layout.js';
import { homePage, notFoundPage, privacyPage, referralPage } from './templates/pages.js';

const SRC = path.dirname(fileURLToPath(import.meta.url));
const LOGO_DIR = path.join(SRC, 'assets/logos');
const LOGO_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml' };
const CACHE_PREFIX = 'igac-';
const SEARCH_LIB_MARKER = '/* @search-lib';

/** Square brand logos live at src/assets/logos/<slug>.(png|jpg|svg); referrals without one fall back to initials. */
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
    logos.set(r.slug, { path: `logos/${file}`, data, type: LOGO_TYPES[path.extname(file).toLowerCase()] });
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
  const css = minifyCss(baseCss) + brandCss;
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
    `script-src 'self' ${cspHash(js)} ${cspHash(speculation)}`,
    `style-src ${cspHash(css)}`,
    "img-src 'self' data:",
    "worker-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'",
  ].join('; ');
  return { css, js, speculation, csp };
};

const outputFileFor = (pagePath) => (pagePath.endsWith('.html') ? pagePath : path.posix.join(pagePath, 'index.html'));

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

const llmsTxt = (config, referrals) =>
  [
    `# ${config.name}`,
    '',
    `> ${config.tagline} Personal UK referral codes from ${config.author}; every offer states what the new customer gets and what the referrer gets.`,
    '',
    '## Offers',
    '',
    ...referrals.map(
      (r) =>
        `- [${r.name} referral ${r.code ? `code ${r.code}` : 'link'}](${absoluteUrl(config.siteUrl, `${r.slug}/`)}): You get ${r.youGet.headline}. I get ${r.iGet.headline}. Last checked ${r.lastChecked}.`,
    ),
    '',
  ].join('\n');

/**
 * Builds the static site into `outDir`.
 * @returns {Promise<{ config: any, files: Map<string, Buffer | string> }>}
 */
export const build = async ({ outDir = path.resolve(SRC, '../dist'), env = process.env, referrals: input = defaultReferrals } = {}) => {
  const config = getConfig(env);
  assertValidReferrals(input);
  const logos = await loadLogos(input);
  const referrals = input.map((r) => (logos.has(r.slug) ? { ...r, logo: logos.get(r.slug).path } : r));
  const assets = await buildAssets(config, referrals);
  const files = new Map();
  for (const logo of logos.values()) files.set(logo.path, logo.data);

  const pages = [homePage(config, referrals), ...referrals.map((r) => referralPage(config, r, referrals)), privacyPage(config, referrals), notFoundPage(config, referrals)];
  for (const page of pages) {
    files.set(outputFileFor(page.path), minifyHtml(layout({ config, assets, page }).toString()));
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
  files.set('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl(config.siteUrl, 'sitemap.xml')}\n`);
  files.set('llms.txt', llmsTxt(config, referrals));
  files.set('.nojekyll', '');
  if (config.cname) files.set('CNAME', `${config.cname}\n`);

  const version = createHash('sha256');
  for (const [name, content] of [...files].sort(([a], [b]) => a.localeCompare(b))) version.update(name).update(content);
  const precache = [
    ...pages.map((p) => sitePath(config.basePath, p.path)),
    ...['favicon.svg', 'icons/favicon-32.png', 'icons/icon-192.png', 'manifest.webmanifest'].map((f) => sitePath(config.basePath, f)),
    ...[...logos.values()].map((l) => sitePath(config.basePath, l.path)),
  ];
  const swTemplate = await readFile(path.join(SRC, 'assets/sw.js'), 'utf8');
  files.set(
    'sw.js',
    swTemplate
      .replace('__PREFIX__', CACHE_PREFIX)
      .replace('__VERSION__', version.digest('hex').slice(0, 12))
      .replace('__PRECACHE__', JSON.stringify(precache))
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
