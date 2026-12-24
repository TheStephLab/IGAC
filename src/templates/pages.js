import { createHash } from 'node:crypto';
import { html } from '../lib/html.js';
import { buildAtomFeed, firstClause, firstThatFits, fitSentences, titleCase } from '../lib/seo.js';
import { absoluteUrl, sitePath } from '../lib/url.js';
import {
  brandClass,
  brandMark,
  card,
  codeChip,
  compareTable,
  faqList,
  formatDate,
  historyTimeline,
  offerButton,
  qrCode,
  rewardSplit,
  searchBox,
  searchEmpty,
  smallPrint,
  stickyCta,
  trustLine,
} from './components.js';

const lcFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/** Google shows roughly 60 characters of a title and 155–160 of a description. */
export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 160;

/** Home cards above the fold on a typical phone/desktop load eagerly; the rest are lazy. */
const EAGER_CARDS = 4;
const FEED_MAX = 50;

/** "A, B, C and D" — capped so long catalogues read "A, B, C and more". */
export const listNames = (names, max = 5) => {
  if (names.length > max) return `${names.slice(0, max).join(', ')} and more`;
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
};

/** "December 2026" — titles carry the build month; the deploy workflow rebuilds on the 1st. */
export const monthYear = (config) =>
  new Intl.DateTimeFormat(config.locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(config.buildDate);

const latest = (dates) => dates.filter(Boolean).sort().at(-1);
const changedOn = (r) => r.lastChanged ?? r.lastChecked;
const latestChange = (referrals) => latest(referrals.map(changedOn));
const latestCheck = (referrals) => latest(referrals.map((r) => r.lastChecked));

/**
 * Groups referrals into their topic hubs and resolves comparisons, so every page template
 * works from the same view of the catalogue. Validation (src/lib/validate.js) guarantees
 * each category belongs to exactly one hub.
 */
export const catalogue = (referrals, { hubs, comparisons }) => {
  const resolvedHubs = hubs.map((h) => ({ ...h, path: `${h.slug}/`, offers: referrals.filter((r) => h.categories.includes(r.category)) }));
  const hubOf = new Map(resolvedHubs.flatMap((h) => h.categories.map((c) => [c, h])));
  const bySlug = new Map(referrals.map((r) => [r.slug, r]));
  const resolvedComparisons = comparisons.map((c) => {
    const offers = c.offers.map((slug) => bySlug.get(slug));
    return { ...c, path: `${c.slug}/`, offers, name: `${offers[0].name} vs ${offers[1].name}`, hub: resolvedHubs.find((h) => h.slug === c.hub) };
  });
  return { referrals, hubs: resolvedHubs, comparisons: resolvedComparisons, hubFor: (r) => hubOf.get(r.category) };
};

/**
 * Every headline snapshot as a dated event, newest first. Events with a `before` are real reward
 * changes; the oldest snapshot of each offer marks when tracking started.
 */
export const changeEvents = (referrals) =>
  referrals
    .flatMap((referral) => (referral.history ?? []).map((now, i, list) => ({ referral, date: now.date, now, before: list[i + 1] })))
    .sort((a, b) => b.date.localeCompare(a.date) || Number(!a.before) - Number(!b.before));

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
    a: 'A daily check compares every offer with the provider’s own pages and updates this site when a reward changes. Each offer shows when it was last checked and when its reward last changed, and the live offer is always confirmed on the provider’s site before you pay or sign up.',
  },
  {
    q: 'Can I use a referral code if I am already a customer?',
    a: 'Almost never — referral rewards are designed for new customers. Each offer page lists its eligibility rules.',
  },
  {
    q: 'Do you track me?',
    a: 'Not personally. There are no cookies, ads or third-party trackers. The site counts page views and logs which offers are clicked, with the time, country and device type, but nothing that could identify you. Clicking an offer takes you straight to the provider, which tracks the referral through the link itself and applies its own cookie policy. The privacy page has the details.',
  },
];

const OFFER_LIST_ID = 'offer-list';

/** Searchable offer grid shared by the home and 404 pages. */
const searchableOffers = (referrals, basePath, headingId, { eager = 0 } = {}) => html`<div class="section-head"><h2 id="${headingId}">All referral offers</h2><p class="muted" data-search-count>${referrals.length} offers · UK</p></div>
${searchBox(OFFER_LIST_ID)}
<ul class="grid" id="${OFFER_LIST_ID}">${referrals.map((r, i) => card(r, basePath, { searchable: true, eager: i < eager }))}</ul>
${searchEmpty()}`;

const siteNodes = (config) => {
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
    },
    { '@type': 'Person', '@id': `${website}#person`, name: config.author, url: website, sameAs: [config.repoUrl] },
  ];
};

const faqEntities = (faqs) =>
  faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }));

const HOME = { name: 'Home', path: '' };

/** Visible breadcrumb trail; the last item is the current page. */
const crumbs = (basePath, trail) => html`<div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><ol>${trail.map((c, i) =>
  i === trail.length - 1
    ? html`<li><span aria-current="page">${c.name}</span></li>`
    : html`<li><a href="${sitePath(basePath, c.path)}">${c.name}</a></li>`,
)}</ol></nav>
</div>`;

const breadcrumbLd = (config, url, trail) => ({
  '@type': 'BreadcrumbList',
  '@id': `${url}#breadcrumb`,
  itemListElement: trail.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: absoluteUrl(config.siteUrl, c.path) })),
});

const itemList = (config, referrals) => ({
  '@type': 'ItemList',
  numberOfItems: referrals.length,
  itemListElement: referrals.map((r, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    url: absoluteUrl(config.siteUrl, `${r.slug}/`),
    name: `${r.name} referral ${r.code ? 'code' : 'link'}`,
  })),
});

/** Horizontal row of topic hubs and head-to-head comparisons. */
const topicNav = (cat, basePath, { label = 'Browse by topic', current } = {}) => html`<nav class="topics" aria-label="${label}"><ul class="chips">
${cat.hubs.map(
  (h) =>
    html`<li><a href="${sitePath(basePath, h.path)}"${h.slug === current ? html` aria-current="page"` : ''}>${h.name} <span class="count">${h.offers.length}<span class="sr-only"> offers</span></span></a></li>`,
)}
${cat.comparisons.map((c) => html`<li><a href="${sitePath(basePath, c.path)}">${c.name}</a></li>`)}
</ul></nav>`;

/** One reward change (or the start of tracking), with the previous headline struck through. */
const changeItem = (event, config) => {
  const { referral: r, now, before } = event;
  const line = (label, value, old) =>
    html`<p><span class="lbl">${label}</span> ${value}${old !== undefined && old !== value ? html` <span class="was"><span class="sr-only">(was </span><s>${old}</s><span class="sr-only">)</span></span>` : ''}</p>`;
  return html`<li class="change ${brandClass(r)}">
<div class="card-head">${brandMark(r, config.basePath)}<div><h3><a href="${sitePath(config.basePath, `${r.slug}/`)}">${r.name}</a></h3><p class="cat"><time datetime="${event.date}">${formatDate(event.date, config.locale)}</time> · ${before ? 'Reward changed' : 'Tracking started'}</p></div></div>
${line('You get', now.youGet, before?.youGet)}
${line('I get', now.iGet, before?.iGet)}
</li>`;
};

export const homePage = (config, cat) => {
  const { referrals } = cat;
  const { basePath, siteUrl, year } = config;
  const names = referrals.map((r) => r.name);
  const changed = latestChange(referrals);
  const url = absoluteUrl(siteUrl);
  const my = monthYear(config);
  const title = firstThatFits(
    [
      `UK Referral Codes & Sign-up Bonuses (${my}) | ${config.name}`,
      `UK Referral Codes & Bonuses (${my}) | ${config.name}`,
      `UK Referral Codes & Sign-up Bonuses ${year} | ${config.name}`,
      `UK Referral Codes ${year} | ${config.name}`,
    ],
    TITLE_MAX,
  );
  const description = fitSentences(
    [
      `Referral codes and invite links for ${listNames(names)}.`,
      'See exactly what you get — and what I get — before you sign up.',
      'No cookies, no ads.',
    ],
    DESCRIPTION_MAX,
  );
  const recent = changeEvents(referrals).filter((e) => e.before).slice(0, 4);

  const body = html`<section class="hero">
<div class="wrap">
<p class="eyebrow">Checked daily · last reward change <time datetime="${changed}">${formatDate(changed, config.locale)}</time></p>
<h1>UK referral codes, <span class="muted">honestly.</span></h1>
<p class="lede">Referral offers for ${referrals.length} services I actually use — with exactly what <strong>you</strong> get and what <strong>I</strong> get spelled out before you click.</p>
${topicNav(cat, basePath)}
</div>
</section>
<section class="section" id="offers" aria-labelledby="offers-title">
<div class="wrap">
${searchableOffers(referrals, basePath, 'offers-title', { eager: EAGER_CARDS })}
</div>
</section>
${recent.length > 0 && html`<section class="section" id="changes" aria-labelledby="changes-title">
<div class="wrap">
<div class="section-head"><h2 id="changes-title">Latest reward changes</h2><p><a href="${sitePath(basePath, 'changes/')}">All changes</a> · <a href="${sitePath(basePath, 'changes.xml')}">Atom feed</a></p></div>
<ul class="changes">${recent.map((e) => changeItem(e, config))}</ul>
</div>
</section>`}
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
    lastmod: changed,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        ...siteNodes(config),
        {
          '@type': 'CollectionPage',
          '@id': `${url}#webpage`,
          url,
          name: title,
          description,
          inLanguage: config.locale,
          isPartOf: { '@id': `${url}#website` },
          dateModified: changed,
          primaryImageOfPage: absoluteUrl(siteUrl, 'og/home.png'),
          mainEntity: itemList(config, referrals),
        },
        { '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: faqEntities(generalFaqs) },
      ],
    },
  };
};

/** "Gousto Referral Code: 65% Off Your First Box (December 2026)", shortening until it fits. */
export const offerTitle = (config, referral) => {
  if (referral.seoTitle) return referral.seoTitle;
  const label = `${referral.name} Referral ${referral.code ? 'Code' : 'Code & Link'}`;
  const hook = referral.titleHook ?? referral.youGet.headline;
  const hooks = [...new Set([titleCase(hook), titleCase(firstClause(hook))])];
  const my = monthYear(config);
  return firstThatFits(
    [...hooks.flatMap((h) => [`${label}: ${h} (${my})`, `${label} ${config.year}: ${h}`]), `${label} (${my})`, `${label} ${config.year}`],
    TITLE_MAX,
  );
};

/** Offers to suggest under an offer: same hub first, then the rest of the catalogue. */
const relatedFor = (referral, cat, max = 3) => {
  const hub = cat.hubFor(referral);
  return cat.referrals
    .filter((r) => r.slug !== referral.slug)
    .sort((a, b) => Number(cat.hubFor(b) === hub) - Number(cat.hubFor(a) === hub))
    .slice(0, max);
};

export const referralPage = (config, cat, referral) => {
  const { basePath, siteUrl } = config;
  const kind = referral.code ? 'code' : 'link';
  const path = `${referral.slug}/`;
  const url = absoluteUrl(siteUrl, path);
  const home = absoluteUrl(siteUrl);
  const hub = cat.hubFor(referral);
  const trail = [HOME, { name: hub.name, path: hub.path }, { name: referral.name, path }];
  const title = offerTitle(config, referral);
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
  const related = relatedFor(referral, cat);
  const modified = changedOn(referral);

  const body = html`${crumbs(basePath, trail)}
<article class="${brandClass(referral)}">
<header class="detail-hero narrow">
<div class="detail-title">${brandMark(referral, basePath, { large: true })}<div><p class="cat">${referral.category}</p>
<h1>${referral.name} referral ${kind}${referral.code && html`: <code>${referral.code}</code>`}</h1></div></div>
<p class="lede">${referral.tagline}.</p>
</header>
<div class="narrow">
<section class="receipt" aria-labelledby="offer-title">
<h2 id="offer-title" class="receipt-title">The ${referral.name} referral offer</h2>
${rewardSplit(referral)}
${codeChip(referral)}
<div class="actions">${offerButton(referral, { large: true, anchor: true })}</div>
${trustLine(referral, config.locale)}
</section>
</div>
<div class="narrow prose">
<h2>The small print</h2>
${smallPrint(referral)}
${qrCode(referral, basePath)}
<h2>How to claim the ${referral.name} referral offer</h2>
<ol class="steps">${referral.steps.map((s) => html`<li><span>${s}</span></li>`)}</ol>
<h2>Good to know</h2>
<ul>${referral.terms.map((t) => html`<li>${t}</li>`)}</ul>
<h2>${referral.name} reward history</h2>
${historyTimeline(referral, config.locale)}
<p><a href="${sitePath(basePath, 'changes/')}">See every reward change on this site</a></p>
<h2>About ${referral.name}</h2>
<p>${referral.summary}</p>
<p>${referral.about}</p>
<h2>${referral.name} referral FAQs</h2>
${faqList(referral.faqs)}
<p class="actions">${offerButton(referral, { large: true, anchor: true })}</p>
</div>
</article>
<section class="section" aria-labelledby="related-title">
<div class="wrap">
<div class="section-head"><h2 id="related-title">More referral codes</h2><p><a href="${sitePath(basePath, hub.path)}">All ${lcFirst(hub.name)} offers</a></p></div>
<ul class="grid">${related.map((r) => card(r, basePath))}</ul>
</div>
</section>
${stickyCta(referral)}`;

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
    modified,
    lastmod: modified,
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
          dateModified: modified,
          breadcrumb: { '@id': `${url}#breadcrumb` },
          about: { '@id': `${url}#brand` },
          primaryImageOfPage: absoluteUrl(siteUrl, ogImage),
          keywords: referral.keywords?.join(', '),
          mainEntity: faqEntities(referral.faqs),
        },
        breadcrumbLd(config, url, trail),
        {
          '@type': 'Organization',
          '@id': `${url}#brand`,
          name: referral.name,
          url: referral.website,
          logo: referral.logo && absoluteUrl(siteUrl, referral.logo),
        },
      ],
    },
  };
};

export const hubPage = (config, cat, hub) => {
  const { basePath, siteUrl, year } = config;
  const url = absoluteUrl(siteUrl, hub.path);
  const home = absoluteUrl(siteUrl);
  const trail = [HOME, { name: hub.name, path: hub.path }];
  const names = hub.offers.map((r) => r.name);
  const changed = latestChange(hub.offers);
  const my = monthYear(config);
  const title = firstThatFits(
    [
      `${hub.topic} Referral Codes (${my}) | ${config.name}`,
      `${hub.topic} Referral Codes (${my})`,
      `${hub.topic} Referral Codes ${year}`,
      `${hub.name} Referral Codes ${year}`,
    ],
    TITLE_MAX,
  );
  const description = fitSentences(
    [
      `Referral codes for ${listNames(names)}, compared side by side.`,
      'See what you get and what I get before you sign up.',
      `Last checked ${formatDate(latestCheck(hub.offers), config.locale)}.`,
    ],
    DESCRIPTION_MAX,
  );
  const comparisons = cat.comparisons.filter((c) => c.hub === hub);

  const body = html`${crumbs(basePath, trail)}
<section class="hero hero-compact">
<div class="wrap">
<p class="eyebrow">${hub.offers.length} offers · last reward change <time datetime="${changed}">${formatDate(changed, config.locale)}</time></p>
<h1>${hub.h1}</h1>
<p class="lede">${hub.intro}</p>
${topicNav(cat, basePath, { label: 'Other topics', current: hub.slug })}
</div>
</section>
<section class="section" aria-labelledby="glance-title">
<div class="wrap">
<h2 id="glance-title">At a glance</h2>
${compareTable(hub.offers, basePath, { labelledBy: 'glance-title', caption: `Headline rewards for each ${lcFirst(hub.name)} referral offer` })}
</div>
</section>
<section class="section" aria-labelledby="offers-title">
<div class="wrap">
<div class="section-head"><h2 id="offers-title">All ${lcFirst(hub.name)} offers</h2><p class="muted">${hub.offers.length} offers · UK</p></div>
<ul class="grid">${hub.offers.map((r, i) => card(r, basePath, { eager: i < 2 }))}</ul>
</div>
</section>
${comparisons.length > 0 && html`<section class="section" aria-labelledby="versus-title">
<div class="wrap">
<h2 id="versus-title">Head to head</h2>
<ul class="link-list">${comparisons.map((c) => html`<li><a href="${sitePath(basePath, c.path)}">${c.name}: referral bonus compared</a></li>`)}</ul>
</div>
</section>`}
<section class="section" aria-labelledby="faq-title">
<div class="narrow">
<h2 id="faq-title">${hub.name} referral FAQs</h2>
${faqList(hub.faqs)}
</div>
</section>`;

  const ogImage = `og/${hub.slug}.png`;
  return {
    path: hub.path,
    title,
    description,
    body,
    ogImage,
    ogImageAlt: `${hub.topic} referral codes — ${listNames(names, 4)}`,
    og: { kicker: `${hub.offers.length} UK referral offers`, title: hub.topic, subtitle: `${listNames(names, 4)} — see what you get, and what I get.` },
    lastmod: changed,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        ...siteNodes(config),
        {
          '@type': 'CollectionPage',
          '@id': `${url}#webpage`,
          url,
          name: title,
          description,
          inLanguage: config.locale,
          isPartOf: { '@id': `${home}#website` },
          dateModified: changed,
          breadcrumb: { '@id': `${url}#breadcrumb` },
          primaryImageOfPage: absoluteUrl(siteUrl, ogImage),
          mainEntity: itemList(config, hub.offers),
        },
        breadcrumbLd(config, url, trail),
        { '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: faqEntities(hub.faqs) },
      ],
    },
  };
};

export const comparisonPage = (config, cat, comparison) => {
  const { basePath, siteUrl, year } = config;
  const [a, b] = comparison.offers;
  const { hub, name } = comparison;
  const url = absoluteUrl(siteUrl, comparison.path);
  const home = absoluteUrl(siteUrl);
  const trail = [HOME, { name: hub.name, path: hub.path }, { name, path: comparison.path }];
  const changed = latestChange(comparison.offers);
  const title = firstThatFits(
    [`${name} Referral Bonus (${monthYear(config)})`, `${name} Referral Bonus ${year}`, `${name} Referral Codes`],
    TITLE_MAX,
  );
  const description = fitSentences(
    [
      `${name} referral bonus compared.`,
      `${a.name}: ${a.youGet.headline}.`,
      `${b.name}: ${b.youGet.headline}.`,
      'See what each needs, and what I get.',
    ],
    DESCRIPTION_MAX,
  );
  const both = (fn) => comparison.offers.map((r) => html`<td>${fn(r)}</td>`);
  const row = (label, fn) => html`<tr><th scope="row">${label}</th>${both(fn)}</tr>`;

  const body = html`${crumbs(basePath, trail)}
<section class="hero hero-compact">
<div class="wrap">
<div class="versus">${brandMark(a, basePath, { large: true })}<span aria-hidden="true">vs</span>${brandMark(b, basePath, { large: true })}</div>
<h1>${name} referral bonus</h1>
<p class="lede">${comparison.intro}</p>
</div>
</section>
<section class="section" aria-labelledby="compare-title">
<div class="wrap">
<h2 id="compare-title">Side by side</h2>
<div class="table-wrap" role="region" aria-labelledby="compare-title" tabindex="0">
<table class="compare compare-vs">
<caption class="sr-only">${name} referral offers compared</caption>
<thead><tr><td></td>${comparison.offers.map((r) => html`<th scope="col" class="${brandClass(r)}"><a href="${sitePath(basePath, `${r.slug}/`)}">${r.name}</a></th>`)}</tr></thead>
<tbody>
${row('You get', (r) => html`<strong>${r.youGet.headline}</strong>`)}
${row('How you unlock it', (r) => r.youGet.detail)}
${row('I get', (r) => html`<strong>${r.iGet.headline}</strong>`)}
${row('When I get it', (r) => r.iGet.detail)}
${row('Referral code', (r) => (r.code ? html`<code>${r.code}</code>` : 'No code — the link applies it'))}
${row('Last checked', (r) => html`<time datetime="${r.lastChecked}">${formatDate(r.lastChecked, config.locale)}</time>`)}
<tr><th scope="row"><span class="sr-only">Links</span></th>${both((r) => html`<span class="${brandClass(r)}">${offerButton(r)}</span>`)}</tr>
</tbody>
</table>
</div>
</div>
</section>
<section class="section" aria-labelledby="claim-title">
<div class="wrap">
<h2 id="claim-title">How to claim each bonus</h2>
<div class="pair">${comparison.offers.map(
  (r) => html`<div class="prose ${brandClass(r)}"><h3>${r.name}</h3>
<ol class="steps">${r.steps.map((s) => html`<li><span>${s}</span></li>`)}</ol>
<p><a href="${sitePath(basePath, `${r.slug}/`)}">Full ${r.name} referral details</a></p></div>`,
)}</div>
</div>
</section>
<section class="section" aria-labelledby="faq-title">
<div class="narrow">
<h2 id="faq-title">${name} FAQs</h2>
${faqList(comparison.faqs)}
</div>
</section>`;

  const ogImage = `og/${comparison.slug}.png`;
  return {
    path: comparison.path,
    title,
    description,
    body,
    ogImage,
    ogImageAlt: `${name} referral bonus compared`,
    og: { kicker: 'Head to head', title: name, subtitle: `${a.name}: ${a.youGet.headline} · ${b.name}: ${b.youGet.headline}` },
    modified: changed,
    lastmod: changed,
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
          dateModified: changed,
          breadcrumb: { '@id': `${url}#breadcrumb` },
          primaryImageOfPage: absoluteUrl(siteUrl, ogImage),
          about: comparison.offers.map((r) => ({ '@type': 'Organization', name: r.name, url: r.website })),
          mainEntity: faqEntities(comparison.faqs),
        },
        breadcrumbLd(config, url, trail),
      ],
    },
  };
};

export const changesPage = (config, cat) => {
  const { basePath, siteUrl } = config;
  const path = 'changes/';
  const url = absoluteUrl(siteUrl, path);
  const home = absoluteUrl(siteUrl);
  const trail = [HOME, { name: 'Reward changes', path }];
  const events = changeEvents(cat.referrals);
  const changed = latestChange(cat.referrals);
  const byDate = new Map();
  for (const e of events) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  const title = `Referral Reward Changes & Offer History | ${config.name}`;
  const description =
    'Every change to the referral rewards on this site, newest first — what you get and what I get, before and after. Checked daily; also available as an Atom feed.';

  const body = html`${crumbs(basePath, trail)}
<section class="hero hero-compact">
<div class="wrap">
<p class="eyebrow">Last reward change <time datetime="${changed}">${formatDate(changed, config.locale)}</time></p>
<h1>Referral reward changes</h1>
<p class="lede">Every change to a headline reward on this site, newest first. A daily check compares each offer with the provider’s own pages; when a reward changes, it is updated here and in the <a href="${sitePath(basePath, 'changes.xml')}">Atom feed</a>.</p>
</div>
</section>
<div class="wrap">
${[...byDate].map(
  ([date, list]) => html`<section class="section" aria-labelledby="d-${date}">
<h2 id="d-${date}"><time datetime="${date}">${formatDate(date, config.locale)}</time></h2>
<ul class="changes">${list.map((e) => changeItem(e, config))}</ul>
</section>`,
)}
</div>`;

  return {
    path,
    title,
    description,
    body,
    ogImage: 'og/home.png',
    ogImageAlt: `${config.name}: ${config.tagline}`,
    lastmod: changed,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        ...siteNodes(config),
        {
          '@type': 'CollectionPage',
          '@id': `${url}#webpage`,
          url,
          name: title,
          description,
          inLanguage: config.locale,
          isPartOf: { '@id': `${home}#website` },
          dateModified: changed,
          breadcrumb: { '@id': `${url}#breadcrumb` },
        },
        breadcrumbLd(config, url, trail),
      ],
    },
  };
};

/** Atom feed of reward changes, so people (and feed readers) can follow offers without visiting. */
export const changesFeed = (config, cat) => {
  const { siteUrl } = config;
  const entries = changeEvents(cat.referrals)
    .slice(0, FEED_MAX)
    .map(({ referral: r, date, now, before }) => {
      const link = absoluteUrl(siteUrl, `${r.slug}/`);
      const was = (value, old) => (old !== undefined && old !== value ? ` (was ${old})` : '');
      const key = createHash('sha256').update(`${now.youGet}|${now.iGet}`).digest('hex').slice(0, 10);
      return {
        id: `${link}#${date}-${key}`,
        title: before ? `${r.name}: ${now.youGet}` : `${r.name} referral offer tracked`,
        link,
        updated: date,
        summary: `You get: ${now.youGet}${was(now.youGet, before?.youGet)}. I get: ${now.iGet}${was(now.iGet, before?.iGet)}.`,
      };
    });
  return buildAtomFeed({
    id: absoluteUrl(siteUrl, 'changes/'),
    title: `${config.name} — referral reward changes`,
    subtitle: 'Changes to what you get and what I get on each referral offer.',
    link: absoluteUrl(siteUrl, 'changes/'),
    self: absoluteUrl(siteUrl, 'changes.xml'),
    author: config.author,
    entries,
  });
};

/** Bump when the privacy page wording changes (drives its sitemap lastmod and "last updated" line). */
export const PRIVACY_UPDATED = '2026-12-24';

export const privacyPage = (config, cat) => {
  const { basePath, siteUrl } = config;
  const path = 'privacy/';
  const url = absoluteUrl(siteUrl, path);
  const home = absoluteUrl(siteUrl);
  const trail = [HOME, { name: 'Privacy & cookies', path }];
  const title = `Privacy & Cookie Policy | ${config.name}`;
  const description =
    'How this referral site handles your privacy: no cookies or tracking scripts, just anonymous visit counts and offer click logs. Providers set their own cookies.';
  const issues = `${config.repoUrl}/issues`;

  const body = html`${crumbs(basePath, trail)}
<article class="narrow prose">
<header class="detail-hero">
<h1>Privacy &amp; cookies</h1>
<p class="lede">The short version: this site sets no cookies and runs no advertising or third-party tracking scripts. It counts page views and logs offer clicks anonymously — nothing that could identify you.</p>
<p class="updated">Last updated <time datetime="${PRIVACY_UPDATED}">${formatDate(PRIVACY_UPDATED, config.locale)}</time>.</p>
</header>
<h2>Cookies on this site</h2>
<p>None. ${config.name} doesn’t set or read cookies, and there are no third-party scripts, embeds, fonts or pixels that could set them. Because nothing is stored for tracking, there is no cookie banner to dismiss — your choice about cookies is made on each provider’s site. (The only cookie involved is my own sign-in to the site’s private statistics page; visitors never have it.)</p>
<h2>Anonymous visit and click statistics</h2>
<p>To see which offers are useful, the site adds one to a daily tally when a page is viewed and when an offer’s “Get offer” or copy button is used. Each tally records only:</p>
<ul>
<li>the date, the page and which offer was clicked or copied;</li>
<li>the website that linked you here (just its domain, such as google.com) or the campaign name in a link’s <code>utm_source</code>;</li>
<li>your country, and whether you are on a phone, tablet or computer.</li>
</ul>
<p>Offer clicks and copies are also logged individually, so I can see when each offer was used. Each entry holds the time, which offer, the page, your country and device type — and nothing else. These statistics are kept indefinitely.</p>
<p>There are no cookies, no device fingerprinting and no visitor IDs, so visits and clicks can’t be linked together or to you. Your IP address is used for a moment to stop the counter being spammed, then discarded — it is never stored. The statistics are kept in a Cloudflare D1 database that only I can read, and no third-party analytics service is involved.</p>
<p>If your browser sends a <a href="https://globalprivacycontrol.org/" rel="noopener">Global Privacy Control</a> signal, nothing is counted at all.</p>
<h2>When you use a referral link</h2>
<p>Clicking “Get offer” (or scanning a QR code) takes you to the provider’s own website. The link carries my referral ID so the provider — or the referral platform they use, such as Mention Me — can credit the referral. From that point their privacy and cookie policies apply, and they may ask for your cookie consent. You can accept or decline cookies there as you would on any site.</p>
<p>Providers linked from this site:</p>
<ul class="cols">${cat.referrals.map((r) => html`<li><a href="${r.website}" rel="noopener">${r.name}</a></li>`)}</ul>
<h2>What I find out about referrals</h2>
<p>Some providers tell me when a referral completes, and a few show the referred person’s first name in their app. I don’t receive your contact details or account information, and I never sell or share anything a provider tells me.</p>
<h2>Data stored on your device</h2>
<p>To make the site fast and usable offline, a service worker keeps a copy of the pages and images you visit in your browser’s cache. If you pick a light or dark theme, that choice is saved in your browser’s local storage (choosing “match system” removes it). Neither contains personal data or is sent anywhere, and you can remove both at any time by clearing this site’s data in your browser settings.</p>
<h2>Hosting</h2>
<p>The site is hosted on Cloudflare Workers. Like any web host, Cloudflare processes technical information such as IP addresses to deliver the site and protect it from attacks — see the <a href="https://www.cloudflare.com/privacypolicy/" rel="noopener">Cloudflare Privacy Policy</a>. I don’t keep request logs — only error messages from the site’s own code.</p>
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
        breadcrumbLd(config, url, trail),
      ],
    },
  };
};

export const notFoundPage = (config, cat) => ({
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
${searchableOffers(cat.referrals, config.basePath, 'all-title')}
</div></section>`,
});
