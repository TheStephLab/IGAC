import { html, raw } from '../lib/html.js';
import { sitePath } from '../lib/url.js';
import { initials } from './images.js';

const EXTERNAL_ICON = raw(
  '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5.5 3.5h7v7M12.5 3.5l-9 9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
);

export const brandClass = (referral) => `brand-${referral.slug}`;

export const monogram = (referral, size = '') =>
  html`<span class="mono ${size}" aria-hidden="true">${initials(referral.name)}</span>`;

/** Primary call-to-action. rel="sponsored" tells search engines this is an incentivised link. */
export const offerButton = (referral, { large = false } = {}) =>
  html`<a class="btn btn-primary${large ? ' btn-lg' : ''}" href="${referral.url}" rel="sponsored noopener">Get offer<span class="sr-only"> from ${referral.name}</span>${EXTERNAL_ICON}</a>`;

/** Shows the code (or explains no code is needed) with a progressively-enhanced copy button. */
export const codeChip = (referral) =>
  referral.code
    ? html`<div class="code"><span class="label">Code</span><code>${referral.code}</code><button type="button" class="copy" data-copy="${referral.code}" data-what="${referral.name} code" hidden>Copy<span class="sr-only"> ${referral.name} code</span></button></div>`
    : html`<div class="code"><span class="label">No code needed — the link applies it</span><button type="button" class="copy" data-copy="${referral.url}" data-what="${referral.name} link" hidden>Copy link<span class="sr-only"> for ${referral.name}</span></button></div>`;

export const rewardSplit = (referral, { detailed = false } = {}) => html`<dl class="split">
<div class="you"><dt>You get</dt><dd>${referral.youGet.headline}${detailed && html`<p>${referral.youGet.detail}</p>`}</dd></div>
<div class="me"><dt>I get</dt><dd>${referral.iGet.headline}${detailed && html`<p>${referral.iGet.detail}</p>`}</dd></div>
</dl>`;

export const card = (referral, basePath) => {
  const detailHref = sitePath(basePath, `${referral.slug}/`);
  return html`<li>
<article class="card ${brandClass(referral)}">
<div class="card-head">${monogram(referral)}<div><h3><a href="${detailHref}">${referral.name}</a></h3><p class="cat">${referral.category}</p></div></div>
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
