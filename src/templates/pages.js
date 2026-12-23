import { html } from '../lib/html.js';
import { firstThatFits, fitSentences } from '../lib/seo.js';
import { absoluteUrl, sitePath } from '../lib/url.js';
import {
  brandClass,
  brandMark,
  card,
  codeChip,
  faqList,
  formatDate,
  offerButton,
  qrCode,
  rewardSplit,
  searchBox,
  searchEmpty,
} from './components.js';

const lcFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/** Google shows roughly 60 characters of a title and 155–160 of a description. */
export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 160;

/** "A, B, C and D" — capped so long catalogues read "A, B, C and more". */
export const listNames = (names, max = 5) => {
  if (names.length > max) return `${names.slice(0, max).join(', ')} and more`;
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
};

const latestCheck = (referrals) => referrals.map((r) => r.lastChecked).sort().at(-1);

export const generalFaqs = [
  {
    q: 'What is a referral code?',
    a: 'A referral code (or invite link) is a personal code that existing customers share with friends. New customers who sign up with one usually get a better welcome offer than signing up directly, and the person who shared it gets a reward too.',
  },
  {
    q: 'Does using your referral links cost me anything?',
    a: 'No. You pay exactly the same as everyone else — often less, when there is a new-customer offer. Any reward I receive is paid by the company, not by you.',
  },
  {
    q: 'Why do you show what you get?',
    a: 'Because you deserve to know. Every offer lists what you get and what I get side by side, so you can decide with all the facts.',
  },
  {
    q: 'Are these offers up to date?',
    a: 'Each offer shows the date I last checked it. Providers change referral rewards regularly, so the live offer is always confirmed on their own site before you pay or sign up.',
  },
  {
    q: 'Can I use a referral code if I am already a customer?',
    a: 'Almost never — referral rewards are designed for new customers. Each offer page lists its eligibility rules.',
  },
  {
    q: 'Do you track me?',
    a: 'No. This site has no cookies, analytics or ads. Clicking an offer takes you straight to the provider, which tracks the referral through the link itself and applies its own cookie policy. The privacy page has the details.',
  },
];

const OFFER_LIST_ID = 'offer-list';

/** Searchable offer grid shared by the home and 404 pages. */
const searchableOffers = (referrals, basePath, headingId) => html`<div class="section-head"><h2 id="${headingId}">All referral offers</h2><p class="muted" data-search-count>${referrals.length} offers · UK</p></div>
${searchBox(OFFER_LIST_ID)}
<ul class="grid" id="${OFFER_LIST_ID}">${referrals.map((r) => card(r, basePath, { searchable: true }))}</ul>
${searchEmpty()}`;

const siteNodes = (config, { searchable = false } = {}) => {
  const website = absoluteUrl(config.siteUrl);
  return [
    {
      '@type': 'WebSite',
      '@id': `${website}#website`,
      url: website,
      name: config.name,
      description: config.tagline,
      inLanguage: config.locale,
      publisher: { '@id': `${website}#person` },
      ...(searchable && {
        potentialAction: {
          '@type': 'SearchAction',
          target: { '@type': 'EntryPoint', urlTemplate: `${website}?q={search_term_string}` },
          'query-input': 'required name=search_term_string',
        },
      }),
    },
    { '@type': 'Person', '@id': `${website}#person`, name: config.author, url: website, sameAs: [config.repoUrl] },
  ];
};

const faqEntities = (faqs) =>
  faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }));

export const homePage = (config, referrals) => {
  const { basePath, siteUrl, year } = config;
  const names = referrals.map((r) => r.name);
  const categories = [...new Set(referrals.map((r) => r.category))];
  const checked = latestCheck(referrals);
  const url = absoluteUrl(siteUrl);
  const title = firstThatFits(
    names.map((_, i) => `${config.name}: Referral Codes ${year} — ${listNames(names, names.length - i)}`),
    TITLE_MAX,
  );
  const description = fitSentences(
    [
      `Referral codes and invite links for ${listNames(names)}.`,
      'See exactly what you get — and what I get — before you sign up.',
      'No cookies, no tracking.',
    ],
    DESCRIPTION_MAX,
  );

  const body = html`<section class="hero">
<div class="wrap">
<p class="eyebrow">Offers last checked <time datetime="${checked}">${formatDate(checked, config.locale)}</time></p>
<h1>Referral codes, <span class="muted">honestly.</span></h1>
<p class="lede">Referral offers for ${referrals.length} services I actually use — with exactly what <strong>you</strong> get and what <strong>I</strong> get spelled out before you click.</p>
<ul class="chips" aria-label="Categories">${categories.map((c) => html`<li>${c}</li>`)}</ul>
</div>
</section>
<section class="section" id="offers" aria-labelledby="offers-title">
<div class="wrap">
${searchableOffers(referrals, basePath, 'offers-title')}
</div>
</section>
<section class="section" id="how-it-works" aria-labelledby="how-title">
<div class="wrap">
<h2 id="how-title">How it works</h2>
<ol class="how">
<li><h3>Pick an offer</h3><p>Compare what you get and what I get. Open the details page for eligibility and step-by-step instructions.</p></li>
<li><h3>Sign up through the link</h3><p>Tap “Get offer”. The referral is tracked by the link itself — some services also accept the code at checkout.</p></li>
<li><h3>Rewards are paid</h3><p>Once you meet the provider’s conditions, any welcome offer is applied and I get my reward.</p></li>
</ol>
</div>
</section>
<section class="section" id="transparency" aria-labelledby="transparency-title">
<div class="narrow note">
<h2 id="transparency-title">Why I show what I get</h2>
<p>Most referral sites hide the fact that someone is earning from your sign-up. I would rather be upfront: every link here is my personal referral link, and every offer shows exactly what I receive if you use it. I only list services I use myself, and I never charge you anything.</p>
</div>
</section>
<section class="section" id="faq" aria-labelledby="faq-title">
<div class="narrow">
<h2 id="faq-title">Frequently asked questions</h2>
${faqList(generalFaqs)}
</div>
</section>`;

  return {
    path: '',
    title,
    description,
    body,
    ogImage: 'og/home.png',
    ogImageAlt: `${config.name}: ${config.tagline}`,
    og: {
      kicker: `${referrals.length} UK referral offers`,
      title: 'Honest referral codes',
      subtitle: `${listNames(names, 4)} — see exactly what you get, and what I get.`,
    },
    lastmod: checked,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        ...siteNodes(config, { searchable: true }),
        {
          '@type': 'CollectionPage',
          '@id': `${url}#webpage`,
          url,
          name: title,
          description,
          inLanguage: config.locale,
          isPartOf: { '@id': `${url}#website` },
          dateModified: checked,
          primaryImageOfPage: absoluteUrl(siteUrl, 'og/home.png'),
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: referrals.length,
            itemListElement: referrals.map((r, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              url: absoluteUrl(siteUrl, `${r.slug}/`),
              name: `${r.name} referral ${r.code ? 'code' : 'link'}`,
            })),
          },
        },
        { '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: faqEntities(generalFaqs) },
      ],
    },
  };
};

const relatedFor = (referral, referrals, max = 3) =>
  referrals
    .filter((r) => r.slug !== referral.slug)
    .sort((a, b) => Number(b.category === referral.category) - Number(a.category === referral.category))
    .slice(0, max);

export const referralPage = (config, referral, referrals) => {
  const { basePath, siteUrl, year } = config;
  const kind = referral.code ? 'code' : 'link';
  const path = `${referral.slug}/`;
  const url = absoluteUrl(siteUrl, path);
  const home = absoluteUrl(siteUrl);
  const kindTitle = kind === 'code' ? 'Code' : 'Link';
  const title =
    referral.seoTitle ??
    firstThatFits(
      [
        `${referral.name} Referral ${kindTitle} ${year}: ${referral.titleHook ?? referral.youGet.headline}`,
        `${referral.name} Referral ${kindTitle} ${year}`,
      ],
      TITLE_MAX,
    );
  const description =
    referral.seoDescription ??
    fitSentences(
      [
        `${referral.name} referral ${kind}${referral.code ? ` ${referral.code}` : ''}.`,
        `You get: ${referral.youGet.headline}.`,
        `I get: ${referral.iGet.headline}.`,
        referral.summary,
        `Checked ${formatDate(referral.lastChecked, config.locale)}.`,
      ],
      DESCRIPTION_MAX,
    );
  const related = relatedFor(referral, referrals);
  const checked = formatDate(referral.lastChecked, config.locale);

  const body = html`<div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><ol>
<li><a href="${sitePath(basePath, '')}">Home</a></li>
<li><a href="${sitePath(basePath, '#offers')}">Referral offers</a></li>
<li><span aria-current="page">${referral.name}</span></li>
</ol></nav>
</div>
<article class="narrow ${brandClass(referral)}">
<header class="detail-hero">
${brandMark(referral, basePath, { large: true })}
<p class="cat">${referral.category}</p>
<h1>${referral.name} referral ${kind}${referral.code && html`: <code>${referral.code}</code>`}</h1>
<p class="lede">${referral.tagline}. ${referral.summary}</p>
</header>
<section class="offer" aria-labelledby="offer-title">
<h2 id="offer-title" class="sr-only">The ${referral.name} referral offer</h2>
${rewardSplit(referral, { detailed: true })}
${codeChip(referral)}
<div class="actions">${offerButton(referral, { large: true })}</div>
${qrCode(referral, basePath)}
<p class="updated">Offer last checked <time datetime="${referral.lastChecked}">${checked}</time>. ${referral.name} sets the reward and may change it — the live offer is shown on their site before you commit.</p>
</section>
<div class="prose">
<h2>How to claim the ${referral.name} referral offer</h2>
<ol class="steps">${referral.steps.map((s) => html`<li><span>${s}</span></li>`)}</ol>
<h2>Good to know</h2>
<ul>${referral.terms.map((t) => html`<li>${t}</li>`)}</ul>
<h2>About ${referral.name}</h2>
<p>${referral.about}</p>
<h2>${referral.name} referral FAQs</h2>
${faqList(referral.faqs)}
<p class="actions">${offerButton(referral, { large: true })}</p>
</div>
</article>
<section class="section" aria-labelledby="related-title">
<div class="wrap">
<div class="section-head"><h2 id="related-title">More referral codes</h2><p><a href="${sitePath(basePath, '#offers')}">See all offers</a></p></div>
<ul class="grid">${related.map((r) => card(r, basePath))}</ul>
</div>
</section>`;

  const ogImage = `og/${referral.slug}.png`;
  return {
    path,
    title,
    description,
    body,
    ogImage,
    ogType: 'article',
    ogImageAlt: `${referral.name} referral ${kind} — you get ${lcFirst(referral.youGet.headline)}`,
    og: {
      kicker: referral.category,
      title: `${referral.name} referral ${kind}`,
      subtitle: `You get: ${referral.youGet.headline}`,
      referral,
    },
    modified: referral.lastChecked,
    lastmod: referral.lastChecked,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        ...siteNodes(config),
        {
          '@type': ['WebPage', 'FAQPage'],
          '@id': `${url}#webpage`,
          url,
          name: title,
          description,
          inLanguage: config.locale,
          isPartOf: { '@id': `${home}#website` },
          author: { '@id': `${home}#person` },
          dateModified: referral.lastChecked,
          breadcrumb: { '@id': `${url}#breadcrumb` },
          about: { '@id': `${url}#brand` },
          primaryImageOfPage: absoluteUrl(siteUrl, ogImage),
          keywords: referral.keywords?.join(', '),
          mainEntity: faqEntities(referral.faqs),
        },
        {
          '@type': 'BreadcrumbList',
          '@id': `${url}#breadcrumb`,
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: home },
            { '@type': 'ListItem', position: 2, name: referral.name, item: url },
          ],
        },
        {
          '@type': 'Organization',
          '@id': `${url}#brand`,
          name: referral.name,
          url: referral.website,
          logo: referral.logo && absoluteUrl(siteUrl, referral.logo),
        },
        {
          '@type': 'HowTo',
          name: `How to claim the ${referral.name} referral offer`,
          step: referral.steps.map((text, i) => ({ '@type': 'HowToStep', position: i + 1, text })),
        },
      ],
    },
  };
};

/** Bump when the privacy page wording changes (drives its sitemap lastmod and "last updated" line). */
export const PRIVACY_UPDATED = '2026-12-23';

export const privacyPage = (config, referrals) => {
  const { basePath, siteUrl } = config;
  const path = 'privacy/';
  const url = absoluteUrl(siteUrl, path);
  const home = absoluteUrl(siteUrl);
  const title = `Privacy & Cookie Policy | ${config.name}`;
  const description =
    'How this referral site handles your privacy: no cookies, analytics or tracking here. Providers you visit through a referral link set their own cookies.';
  const issues = `${config.repoUrl}/issues`;

  const body = html`<div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><ol>
<li><a href="${sitePath(basePath, '')}">Home</a></li>
<li><span aria-current="page">Privacy &amp; cookies</span></li>
</ol></nav>
</div>
<article class="narrow prose">
<header class="detail-hero">
<h1>Privacy &amp; cookies</h1>
<p class="lede">The short version: this site sets no cookies and runs no analytics, advertising or tracking scripts. Nothing you do here is recorded by me.</p>
<p class="updated">Last updated <time datetime="${PRIVACY_UPDATED}">${formatDate(PRIVACY_UPDATED, config.locale)}</time>.</p>
</header>
<h2>Cookies on this site</h2>
<p>None. ${config.name} doesn’t set or read cookies, and there are no third-party scripts, embeds, fonts or pixels that could set them. Because nothing is stored for tracking, there is no cookie banner to dismiss — your choice about cookies is made on each provider’s site.</p>
<h2>When you use a referral link</h2>
<p>Clicking “Get offer” (or scanning a QR code) takes you to the provider’s own website. The link carries my referral ID so the provider — or the referral platform they use, such as Mention Me — can credit the referral. From that point their privacy and cookie policies apply, and they may ask for your cookie consent. You can accept or decline cookies there as you would on any site.</p>
<p>Providers linked from this site:</p>
<ul class="cols">${referrals.map((r) => html`<li><a href="${r.website}" rel="noopener">${r.name}</a></li>`)}</ul>
<h2>What I find out about referrals</h2>
<p>Some providers tell me when a referral completes, and a few show the referred person’s first name in their app. I don’t receive your contact details or account information, and I never sell or share anything a provider tells me.</p>
<h2>Data stored on your device</h2>
<p>To make the site fast and usable offline, a service worker keeps a copy of these pages and images in your browser’s cache. It contains no personal data, and you can remove it at any time by clearing this site’s data in your browser settings.</p>
<h2>Hosting</h2>
<p>The site is hosted on GitHub Pages. Like any web host, GitHub may log technical information such as IP addresses to keep the service secure — see the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" rel="noopener">GitHub General Privacy Statement</a>. I don’t have access to those logs.</p>
<h2>Contact</h2>
<p>Questions or corrections? <a href="${issues}">Open an issue on GitHub</a>.</p>
</article>`;

  return {
    path,
    title,
    description,
    body,
    ogImage: 'og/home.png',
    ogImageAlt: `${config.name}: ${config.tagline}`,
    lastmod: PRIVACY_UPDATED,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        ...siteNodes(config),
        {
          '@type': 'WebPage',
          '@id': `${url}#webpage`,
          url,
          name: title,
          description,
          inLanguage: config.locale,
          isPartOf: { '@id': `${home}#website` },
          dateModified: PRIVACY_UPDATED,
          breadcrumb: { '@id': `${url}#breadcrumb` },
        },
        {
          '@type': 'BreadcrumbList',
          '@id': `${url}#breadcrumb`,
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: home },
            { '@type': 'ListItem', position: 2, name: 'Privacy & cookies', item: url },
          ],
        },
      ],
    },
  };
};

export const notFoundPage = (config, referrals) => ({
  path: '404.html',
  title: `Page not found | ${config.name}`,
  description: 'This page does not exist. Browse all referral codes instead.',
  robots: 'noindex, follow',
  canonical: false,
  ogImage: 'og/home.png',
  ogImageAlt: config.name,
  body: html`<section class="hero"><div class="wrap">
<h1>Page not found</h1>
<p class="lede">That page doesn’t exist (or the offer has ended). Here’s everything that’s currently available.</p>
<p><a class="btn btn-primary" href="${sitePath(config.basePath, '')}">Back to all offers</a></p>
</div></section>
<section class="section" aria-labelledby="all-title"><div class="wrap">
${searchableOffers(referrals, config.basePath, 'all-title')}
</div></section>`,
});
