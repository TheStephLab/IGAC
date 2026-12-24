const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const HEX = /^#[0-9a-f]{6}$/i;

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const isIsoDate = (v) => ISO_DATE.test(v ?? '') && !Number.isNaN(Date.parse(v));

/** Hedges and catch-alls that hide the real figure ("up to £50", "around £20", "discount on your first box"). */
const VAGUE = /\b(?:up to|around|approx(?:\.|imately)?|roughly|circa|about £|varies|the same|a discount|discounts? on|money off|big discount)\b/i;
/** A headline must name a number, unless it says plainly that there is no extra reward. */
const isExplicitOffer = (v) => isNonEmptyString(v) && !VAGUE.test(v) && (/\d/.test(v) || /\bno extra\b/i.test(v));
const isUnhedged = (v) => !VAGUE.test(v ?? '');

const isHttpsUrl = (v) => {
  try {
    return new URL(v).protocol === 'https:';
  } catch {
    return false;
  }
};

/**
 * Validates referral entries and returns a list of human-readable problems (empty when valid).
 * Keeping this strict means a typo in the data file fails the build instead of shipping a broken page.
 */
export const findReferralProblems = (referrals) => {
  const problems = [];
  if (!Array.isArray(referrals) || referrals.length === 0) return ['Expected a non-empty array of referrals'];

  const seen = new Set();
  referrals.forEach((r, i) => {
    const at = `referrals[${i}]${r?.slug ? ` (${r.slug})` : ''}`;
    const req = (field, ok, msg) => {
      if (!ok) problems.push(`${at}: ${field} ${msg}`);
    };

    req('slug', SLUG.test(r.slug ?? ''), 'must be lowercase kebab-case');
    if (seen.has(r.slug)) problems.push(`${at}: slug is duplicated`);
    seen.add(r.slug);

    for (const field of ['name', 'category', 'tagline', 'summary', 'about']) {
      req(field, isNonEmptyString(r[field]), 'is required');
    }
    req('url', isHttpsUrl(r.url), 'must be an https URL');
    req('website', isHttpsUrl(r.website), 'must be an https URL');
    req('brandColor', HEX.test(r.brandColor ?? ''), 'must be a 6-digit hex colour');
    req('lastChecked', isIsoDate(r.lastChecked), 'must be YYYY-MM-DD');
    if (r.lastChanged !== undefined) {
      req('lastChanged', isIsoDate(r.lastChanged), 'must be YYYY-MM-DD when set');
      req('lastChanged', !(r.lastChanged > r.lastChecked), 'cannot be after lastChecked');
    }
    if (r.history !== undefined) {
      const entries = Array.isArray(r.history) ? r.history : [];
      req(
        'history',
        entries.length > 0 &&
          entries.every((h) => isIsoDate(h?.date) && isNonEmptyString(h?.youGet) && isNonEmptyString(h?.iGet)) &&
          entries.every((h, j) => j === 0 || h.date <= entries[j - 1].date),
        'must be a newest-first list of { date, youGet, iGet } when set',
      );
      req(
        'history[0]',
        entries[0]?.youGet === r.youGet?.headline && entries[0]?.iGet === r.iGet?.headline,
        'must match the current youGet/iGet headlines — add an entry dated today when you change them',
      );
    }
    if (r.code !== undefined) req('code', isNonEmptyString(r.code), 'must be a non-empty string when set');
    for (const field of ['titleHook', 'seoTitle', 'seoDescription']) {
      if (r[field] !== undefined) req(field, isNonEmptyString(r[field]), 'must be a non-empty string when set');
    }

    if (r.sources !== undefined) {
      req('sources', Array.isArray(r.sources) && r.sources.every(isHttpsUrl), 'must be a list of https URLs when set');
    }
    for (const side of ['youGet', 'iGet']) {
      req(`${side}.headline`, isNonEmptyString(r[side]?.headline), 'is required');
      if (isNonEmptyString(r[side]?.headline)) {
        req(`${side}.headline`, isExplicitOffer(r[side].headline), 'must state the exact offer (e.g. "50% off your first box", "£20 credit") — no "up to", "around" or "a discount"');
      }
      req(`${side}.detail`, isNonEmptyString(r[side]?.detail), 'is required');
    }
    for (const field of ['tagline', 'titleHook', 'seoTitle', 'seoDescription']) {
      if (isNonEmptyString(r[field])) req(field, isUnhedged(r[field]), 'must state the exact offer — no "up to", "around" or "a discount"');
    }
    for (const list of ['steps', 'terms']) {
      req(list, Array.isArray(r[list]) && r[list].length > 0 && r[list].every(isNonEmptyString), 'must be a non-empty list of strings');
    }
    req(
      'faqs',
      Array.isArray(r.faqs) && r.faqs.length > 0 && r.faqs.every((f) => isNonEmptyString(f?.q) && isNonEmptyString(f?.a)),
      'must be a non-empty list of { q, a }',
    );
  });
  return problems;
};

export const assertValidReferrals = (referrals) => {
  const problems = findReferralProblems(referrals);
  if (problems.length) throw new Error(`Invalid referral data:\n  - ${problems.join('\n  - ')}`);
  return referrals;
};

/** Paths the build reserves for its own pages, so a hub or comparison can't overwrite them. */
export const RESERVED_SLUGS = ['privacy', 'changes', 'og', 'icons', 'logos', 'fonts'];

const isFaqList = (faqs) =>
  Array.isArray(faqs) && faqs.length > 0 && faqs.every((f) => isNonEmptyString(f?.q) && isNonEmptyString(f?.a));

/**
 * Validates hub and comparison pages against the referral catalogue. Every referral category must
 * belong to exactly one hub, so adding an offer in a new category fails the build until it has a home.
 */
export const findHubProblems = ({ hubs, comparisons }, referrals) => {
  const problems = [];
  const taken = new Set([...RESERVED_SLUGS, ...referrals.map((r) => r.slug)]);
  const claim = (slug, label) => {
    if (!SLUG.test(slug ?? '')) problems.push(`${label}: slug must be lowercase-kebab-case`);
    else if (taken.has(slug)) problems.push(`${label}: slug "${slug}" is already used`);
    taken.add(slug);
  };

  const hubOf = new Map();
  for (const [i, hub] of (hubs ?? []).entries()) {
    const label = `hub ${hub?.slug ?? `#${i}`}`;
    claim(hub?.slug, label);
    for (const field of ['name', 'topic', 'h1', 'intro']) {
      if (!isNonEmptyString(hub?.[field])) problems.push(`${label}: ${field} is required`);
    }
    if (!isFaqList(hub?.faqs)) problems.push(`${label}: faqs must be a non-empty list of { q, a }`);
    if (!Array.isArray(hub?.categories) || hub.categories.length === 0) problems.push(`${label}: categories must be a non-empty list`);
    for (const category of hub?.categories ?? []) {
      if (hubOf.has(category)) problems.push(`${label}: category "${category}" is already in hub ${hubOf.get(category)}`);
      hubOf.set(category, hub.slug);
    }
    if (!referrals.some((r) => hub?.categories?.includes(r.category))) problems.push(`${label}: has no offers`);
  }
  for (const category of new Set(referrals.map((r) => r.category))) {
    if (!hubOf.has(category)) problems.push(`category "${category}" is not in any hub (add it to src/data/hubs.json)`);
  }

  const slugs = new Set(referrals.map((r) => r.slug));
  for (const [i, c] of (comparisons ?? []).entries()) {
    const label = `comparison ${c?.slug ?? `#${i}`}`;
    claim(c?.slug, label);
    if (!Array.isArray(c?.offers) || c.offers.length !== 2 || c.offers[0] === c.offers[1]) problems.push(`${label}: offers must name two different referrals`);
    for (const slug of c?.offers ?? []) if (!slugs.has(slug)) problems.push(`${label}: unknown offer "${slug}"`);
    if (!hubs?.some((h) => h.slug === c?.hub)) problems.push(`${label}: unknown hub "${c?.hub}"`);
    if (!isNonEmptyString(c?.intro)) problems.push(`${label}: intro is required`);
    if (!isFaqList(c?.faqs)) problems.push(`${label}: faqs must be a non-empty list of { q, a }`);
  }
  return problems;
};

export const assertValidHubs = (site, referrals) => {
  const problems = findHubProblems(site, referrals);
  if (problems.length) throw new Error(`Invalid hub data:\n  - ${problems.join('\n  - ')}`);
  return site;
};
