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
<input type="search" id="q" name="q" placeholder="Search by name, category or reward" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-controls="${listId}">
<kbd class="search-key" aria-hidden="true">/</kbd>
</form>
</search>`;

export const searchEmpty = () => html`<div class="empty" data-search-empty hidden>
<p>No offers match “<strong data-search-term></strong>”. Try a service name, a category like “banking”, or a reward like “£50”.</p>
<button type="button" class="btn btn-ghost" data-search-clear>Clear search</button>
</div>`;

export const searchNavLink = (basePath) =>
  html`<a class="nav-search" href="${sitePath(basePath, '#search')}" data-enhance hidden>${SEARCH_ICON}<span>Search</span></a>`;

/**
 * The brand's logo tile, or a lettered fallback until a logo is added to src/assets/logos/.
 * Decorative (alt="") because the brand name is always next to it.
 */
export const brandMark = (referral, basePath, { large = false } = {}) => {
  const size = large ? 72 : 48;
  const cls = `mono${large ? ' mono-lg' : ''}`;
  return referral.logo
    ? html`<img class="${cls} logo" src="${sitePath(basePath, referral.logo)}" alt="" width="${size}" height="${size}" decoding="async"${large ? '' : raw(' loading="lazy"')}>`
    : html`<span class="${cls}" aria-hidden="true">${initials(referral.name)}</span>`;
};

/** Primary call-to-action. rel="sponsored" tells search engines this is an incentivised link. */
export const offerButton = (referral, { large = false } = {}) =>
  html`<a class="btn btn-primary${large ? ' btn-lg' : ''}" href="${referral.url}" rel="sponsored noopener">Get offer<span class="sr-only"> from ${referral.name}</span>${EXTERNAL_ICON}</a>`;

/** Shows the code (or explains no code is needed) with a progressively-enhanced copy button. */
export const codeChip = (referral) =>
  referral.code
    ? html`<div class="code"><span class="label">Code</span><code>${referral.code}</code><button type="button" class="copy" data-copy="${referral.code}" data-what="${referral.name} code" hidden>Copy<span class="sr-only"> ${referral.name} code</span></button></div>`
    : html`<div class="code"><span class="label">No code needed — the link applies it</span><button type="button" class="copy" data-copy="${referral.url}" data-what="${referral.name} link" hidden>Copy link<span class="sr-only"> for ${referral.name}</span></button></div>`;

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

export const rewardSplit = (referral, { detailed = false } = {}) => html`<dl class="split">
<div class="you"><dt>You get</dt><dd>${referral.youGet.headline}${detailed && html`<p>${referral.youGet.detail}</p>`}</dd></div>
<div class="me"><dt>I get</dt><dd>${referral.iGet.headline}${detailed && html`<p>${referral.iGet.detail}</p>`}</dd></div>
</dl>`;

export const card = (referral, basePath, { searchable = false } = {}) => {
  const detailHref = sitePath(basePath, `${referral.slug}/`);
  return html`<li${searchable && html` data-name="${referral.name}" data-terms="${searchTerms(referral)}"`}>
<article class="card ${brandClass(referral)}">
<div class="card-head">${brandMark(referral, basePath)}<div><h3><a href="${detailHref}">${referral.name}</a></h3><p class="cat">${referral.category}</p></div></div>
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
