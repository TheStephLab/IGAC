const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const HEX = /^#[0-9a-f]{6}$/i;

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;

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
    req('lastChecked', ISO_DATE.test(r.lastChecked ?? '') && !Number.isNaN(Date.parse(r.lastChecked)), 'must be YYYY-MM-DD');
    if (r.code !== undefined) req('code', isNonEmptyString(r.code), 'must be a non-empty string when set');
    for (const field of ['titleHook', 'seoTitle', 'seoDescription']) {
      if (r[field] !== undefined) req(field, isNonEmptyString(r[field]), 'must be a non-empty string when set');
    }

    if (r.sources !== undefined) {
      req('sources', Array.isArray(r.sources) && r.sources.every(isHttpsUrl), 'must be a list of https URLs when set');
    }
    for (const side of ['youGet', 'iGet']) {
      req(`${side}.headline`, isNonEmptyString(r[side]?.headline), 'is required');
      req(`${side}.detail`, isNonEmptyString(r[side]?.detail), 'is required');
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
