import { html, raw } from '../lib/html.js';
import { qrSvg } from '../lib/qr.js';
import { normaliseSearch } from '../lib/search.js';
import { sitePath } from '../lib/url.js';
import { initials } from './images.js';

const EXTERNAL_ICON = raw(
  '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5.5 3.5h7v7M12.5 3.5l-9 9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
);

export const brandClass = (referral) => `brand-${referral.slug}`;

/** Pre-normalised, de-duplicated words the client-side search matches against (kept compact for page weight). */
export const searchTerms = (referral) => {
  const parts = [
    referral.name,
    referral.slug,
    referral.category,
    referral.tagline,
    referral.summary,
    referral.youGet.headline,
    referral.iGet.headline,
    referral.code,
    ...(referral.keywords ?? []),
  ];
  return [...new Set(normaliseSearch(parts.filter(Boolean).join(' ')).split(' '))].join(' ');
};

const SEARCH_ICON = raw(
  '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="8.5" cy="8.5" r="5.75" fill="none" stroke="currentColor" stroke-width="2"/><path d="m13 13 4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
);

/** Progressive enhancement: hidden until the client script can filter `listId`, so it never shows up broken. */
export const searchBox = (listId) => html`<search class="search" id="search" data-search-list="${listId}" hidden>
<form class="search-field">
<label for="q" class="sr-only">Search referral offers</label>
${SEARCH_ICON}
<input type="search" id="q" name="q" placeholder="Search offers or rewards" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-controls="${listId}">
<kbd class="search-key" aria-hidden="true">/</kbd>
</form>
</search>`;

export const searchEmpty = () => html`<div class="empty" data-search-empty hidden>
<p>No offers match “<strong data-search-term></strong>”. Try a service name, a category like “banking”, or a reward like “£50”.</p>
<button type="button" class="btn btn-ghost" data-search-clear>Clear search</button>
</div>`;

export const searchNavLink = (basePath) =>
  html`<a class="nav-search" href="${sitePath(basePath, '#search')}" data-enhance hidden>${SEARCH_ICON}<span>Search</span></a>`;

const THEME_OPTIONS = [
  ['system', 'Match system', '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'],
  ['light', 'Light', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'],
  ['dark', 'Dark', '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/>'],
];

/**
 * Light / dark / system theme picker. Needs JavaScript (it persists to localStorage), so it ships hidden and
 * client.js reveals it; without JS the site simply follows the system setting.
 */
export const themeSwitch = () => html`<fieldset class="theme-switch" data-theme-switch data-enhance hidden>
<legend class="sr-only">Colour theme</legend>
${THEME_OPTIONS.map(([value, label, icon]) => html`<label title="${label}"><input type="radio" name="theme" value="${value}"${value === 'system' ? ' checked' : ''}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${raw(icon)}</svg><span class="sr-only">${label}</span></label>`)}
</fieldset>`;

/**
 * The brand's logo tile, or a lettered fallback until a logo is added to src/assets/logos/.
 * Raster logos ship as 96/144px WebP with srcset; SVGs scale on their own.
 * Decorative (alt="") because the brand name is always next to it.
 */
export const brandMark = (referral, basePath, { large = false, eager = large } = {}) => {
  const size = large ? 72 : 48;
  const cls = `mono${large ? ' mono-lg' : ''}`;
  if (!referral.logo) return html`<span class="${cls}" aria-hidden="true">${initials(referral.name)}</span>`;
  const set = referral.logoSet;
  const src = set ? set[large ? set.length - 1 : 0][0] : referral.logo;
  const srcset = set && raw(` srcset="${set.map(([p, w]) => `${sitePath(basePath, p)} ${w}w`).join(', ')}" sizes="${size}px"`);
  return html`<img class="${cls} logo" src="${sitePath(basePath, src)}"${srcset} alt="" width="${size}" height="${size}" decoding="async"${eager ? '' : raw(' loading="lazy"')}>`;
};

/** Primary call-to-action. rel="sponsored" tells search engines this is an incentivised link. */
export const offerButton = (referral, { large = false, anchor = false } = {}) =>
  html`<a class="btn btn-primary${large ? ' btn-lg' : ''}" href="${referral.url}" rel="sponsored noopener" data-offer="${referral.slug}"${anchor && raw(' data-cta')}>Get offer<span class="sr-only"> from ${referral.name}</span>${EXTERNAL_ICON}</a>`;

/** Shows the code (or explains no code is needed) with a progressively-enhanced copy button. */
export const codeChip = (referral) =>
  referral.code
    ? html`<div class="code"><span class="label">Code</span><code>${referral.code}</code><button type="button" class="copy" data-copy="${referral.code}" data-what="${referral.name} code" data-offer="${referral.slug}" hidden>Copy<span class="sr-only"> ${referral.name} code</span></button></div>`
    : html`<div class="code"><span class="label">No code needed — the link applies it</span><button type="button" class="copy" data-copy="${referral.url}" data-what="${referral.name} link" data-offer="${referral.slug}" hidden>Copy link<span class="sr-only"> for ${referral.name}</span></button></div>`;

/** Build-time QR code for the referral link, tinted with the brand colour and badged with its logo. */
export const qrCode = (referral, basePath) => {
  const svg = qrSvg({
    text: referral.url,
    label: `QR code for the ${referral.name} referral link`,
    id: `qr-${referral.slug}`,
    color: referral.brandColor,
    logoHref: referral.logo && sitePath(basePath, referral.logo),
  });
  return html`<figure class="qr">${raw(svg)}<figcaption><strong>Scan to open on your phone</strong><span>On a computer? Point your phone’s camera at the code to open the ${referral.name} referral link — or show it to a friend.</span></figcaption></figure>`;
};

export const rewardSplit = (referral) => html`<dl class="split">
<div class="you"><dt>You get</dt><dd>${referral.youGet.headline}</dd></div>
<div class="me"><dt>I get</dt><dd>${referral.iGet.headline}</dd></div>
</dl>`;

/** The detail behind each headline — shown under the receipt so the headline and CTA stay above the fold. */
export const smallPrint = (referral) => html`<dl class="small-print">
<div><dt>What you get</dt><dd>${referral.youGet.detail}</dd></div>
<div><dt>What I get</dt><dd>${referral.iGet.detail}</dd></div>
</dl>`;

const hostOf = (url) => new URL(url).hostname.replace(/^www\./, '');

/** Where and when the offer was verified — the facts behind "last checked". */
export const trustLine = (referral, locale) => {
  const hosts = [...new Set((referral.sources ?? [referral.url]).map(hostOf))];
  const changed = referral.lastChanged ?? referral.lastChecked;
  return html`<p class="updated">Checked against ${hosts.join(' and ')} on <time datetime="${referral.lastChecked}">${formatDate(referral.lastChecked, locale)}</time> · rewards last changed <time datetime="${changed}">${formatDate(changed, locale)}</time>. A daily check compares this page with ${referral.name}’s own pages and updates it when the reward changes; the live offer on their site is the one that applies.</p>`;
};

/** Newest-first headline history kept by the offer checker. */
export const historyTimeline = (referral, locale) => {
  const history = referral.history ?? [];
  return html`<ol class="timeline">${history.map(
    (h, i) => html`<li><time datetime="${h.date}">${formatDate(h.date, locale)}</time>${i === history.length - 1 ? html` <span class="muted">· tracking started</span>` : ''}
<p><span class="lbl">You get</span> ${h.youGet}</p><p><span class="lbl">I get</span> ${h.iGet}</p></li>`,
  )}</ol>`;
};

/** Mobile-only bar that keeps the CTA in reach once the receipt's button scrolls away (see client.js). */
export const stickyCta = (referral) => html`<div class="sticky-cta ${brandClass(referral)}" data-sticky-cta hidden>
<p><strong>${referral.name}</strong><span>${referral.youGet.headline}</span></p>
${offerButton(referral)}
</div>`;

/** Scrollable comparison table of headline rewards, linking each row to its offer page. */
export const compareTable = (referrals, basePath, { labelledBy, caption }) => html`<div class="table-wrap" role="region" aria-labelledby="${labelledBy}" tabindex="0">
<table class="compare">
<caption class="sr-only">${caption}</caption>
<thead><tr><th scope="col">Offer</th><th scope="col">You get</th><th scope="col">I get</th><th scope="col">Code</th></tr></thead>
<tbody>${referrals.map(
  (r) => html`<tr class="${brandClass(r)}"><th scope="row"><a href="${sitePath(basePath, `${r.slug}/`)}">${r.name}</a></th><td data-label="You get">${r.youGet.headline}</td><td data-label="I get">${r.iGet.headline}</td><td data-label="Code">${r.code ? html`<code>${r.code}</code>` : html`<span class="muted">Link only</span>`}</td></tr>`,
)}</tbody>
</table>
</div>`;

export const card = (referral, basePath, { searchable = false, eager = false } = {}) => {
  const detailHref = sitePath(basePath, `${referral.slug}/`);
  return html`<li${searchable && html` data-name="${referral.name}" data-terms="${searchTerms(referral)}"`}>
<article class="card ${brandClass(referral)}">
<div class="card-head">${brandMark(referral, basePath, { eager })}<div><h3><a href="${detailHref}">${referral.name}</a></h3><p class="cat">${referral.category}</p></div></div>
<p class="summary">${referral.tagline}</p>
${rewardSplit(referral)}
${codeChip(referral)}
<div class="actions">${offerButton(referral)}<a class="btn btn-ghost" href="${detailHref}">Details<span class="sr-only"> about the ${referral.name} offer</span></a></div>
</article>
</li>`;
};

export const faqList = (faqs) => html`<div class="faq">
${faqs.map((f) => html`<details><summary>${f.q}</summary><div><p>${f.a}</p></div></details>`)}
</div>`;

export const formatDate = (iso, locale) =>
  new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));
