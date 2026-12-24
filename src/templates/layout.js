import { html, raw } from '../lib/html.js';
import { serializeJsonLd } from '../lib/seo.js';
import { absoluteUrl, sitePath } from '../lib/url.js';
import { searchNavLink, themeSwitch } from './components.js';
import { markSvg } from './images.js';

/**
 * Wraps page content in the full document shell with all SEO, social and PWA metadata.
 * @param {{ config: any, assets: { css: string, js: string, speculation: string, csp: string, font?: string }, page: {
 *   path: string, title: string, description: string, body: any, ogImage: string, ogImageAlt: string,
 *   ogType?: string, jsonLd?: object, robots?: string, modified?: string, canonical?: boolean,
 * }, topics?: { name: string, path: string }[] }} input
 */
export const layout = ({ config, assets, page, topics = [] }) => {
  const { siteUrl, basePath, theme } = config;
  const canonical = absoluteUrl(siteUrl, page.path);
  const ogImage = absoluteUrl(siteUrl, page.ogImage);
  const href = (path) => sitePath(basePath, path);
  const robots = page.robots ?? 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  const showCanonical = page.canonical !== false;

  return html`<!doctype html>
<html lang="${config.locale}" dir="ltr" data-base="${basePath}"${config.analytics ? html` data-beacon="${href('e')}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${assets.csp}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${page.title}</title>
<meta name="description" content="${page.description}">
<meta name="robots" content="${robots}">
${showCanonical && html`<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="${config.locale}" href="${canonical}">
<link rel="alternate" hreflang="x-default" href="${canonical}">`}
<meta name="author" content="${config.author}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="${theme.light}" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="${theme.dark}" media="(prefers-color-scheme: dark)">
<meta name="format-detection" content="telephone=no">
<link rel="icon" href="${href('favicon.svg')}" type="image/svg+xml">
<link rel="icon" href="${href('icons/favicon-32.png')}" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="${href('icons/apple-touch-icon.png')}">
<link rel="manifest" href="${href('manifest.webmanifest')}">
<link rel="sitemap" type="application/xml" href="${href('sitemap.xml')}">
<link rel="alternate" type="application/atom+xml" title="${config.name} — reward changes" href="${href('changes.xml')}">
${assets.font && html`<link rel="preload" href="${href(assets.font)}" as="font" type="font/woff2" crossorigin>`}
<meta property="og:type" content="${page.ogType ?? 'website'}">
<meta property="og:site_name" content="${config.name}">
<meta property="og:locale" content="${config.ogLocale}">
<meta property="og:title" content="${page.title}">
<meta property="og:description" content="${page.description}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${ogImage}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${page.ogImageAlt}">
${page.modified && html`<meta property="article:modified_time" content="${page.modified}">`}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${page.title}">
<meta name="twitter:description" content="${page.description}">
<meta name="twitter:image" content="${ogImage}">
<meta name="twitter:image:alt" content="${page.ogImageAlt}">
${assets.themeBoot && html`<script>${raw(assets.themeBoot)}</script>`}
<style>${raw(assets.css)}</style>
${page.jsonLd && html`<script type="application/ld+json">${raw(serializeJsonLd(page.jsonLd))}</script>`}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
<div class="wrap">
<a class="brand" href="${href('')}" aria-label="${config.name} — home">${raw(markSvg())}<span>${config.name}</span></a>
${searchNavLink(basePath)}
<button type="button" class="menu-toggle" popovertarget="site-menu" aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="menu-top" d="M4 8h16"/><path class="menu-bottom" d="M4 16h16"/></svg></button>
<div class="site-menu" id="site-menu" popover>
<nav class="nav" aria-label="Main">
<a href="${href('#offers')}">Offers</a>
<a href="${href('changes/')}">Changes</a>
<a href="${href('#faq')}">FAQ</a>
</nav>
<div class="menu-theme"><span class="menu-label" aria-hidden="true">Theme</span>${themeSwitch()}</div>
</div>
</div>
</header>
<main id="main" tabindex="-1">
${page.body}
</main>
<footer class="site-footer">
<div class="wrap">
${topics.length > 0 && html`<nav aria-label="Topics">
${topics.map((t) => html`<a href="${href(t.path)}">${t.name}</a>`)}
</nav>`}
<nav aria-label="Footer">
<a href="${href('')}">All referral codes</a>
<a href="${href('#how-it-works')}">How it works</a>
<a href="${href('changes/')}">Reward changes</a>
<a href="${href('changes.xml')}">Atom feed</a>
<a href="${href('#transparency')}">Transparency</a>
<a href="${href('privacy/')}">Privacy &amp; cookies</a>
<a href="${href('sitemap.xml')}">Sitemap</a>
<a href="${config.repoUrl}">Source code</a>
</nav>
<p><strong>Disclosure:</strong> links marked “Get offer” are personal referral links. If you sign up through one, I may receive the reward shown alongside it — and you get any new-customer offer shown. Offers are set by each provider and can change; always check the provider’s page before you commit.</p>
<p>No cookies, no personal tracking, no ads — <a href="${href('privacy/')}">privacy policy</a>. © ${config.year} ${config.author}.</p>
</div>
</footer>
<p id="live" class="sr-only" role="status" aria-live="polite"></p>
<script type="speculationrules">${raw(assets.speculation)}</script>
<script>${raw(assets.js)}</script>
</body>
</html>
`;
};
