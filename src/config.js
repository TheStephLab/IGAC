import { normaliseSiteUrl } from './lib/url.js';

const DEFAULT_SITE_URL = 'http://localhost:8080/';

/**
 * Site-wide settings. `SITE_URL` (e.g. https://thestephlab.github.io/IGAC/ or a custom domain)
 * controls canonical URLs and the base path used for every internal link.
 */
export const getConfig = (env = process.env) => {
  const siteUrl = normaliseSiteUrl(env.SITE_URL || DEFAULT_SITE_URL);
  const buildDate = env.BUILD_DATE ? new Date(env.BUILD_DATE) : new Date();
  if (Number.isNaN(buildDate.getTime())) throw new Error(`Invalid BUILD_DATE: ${env.BUILD_DATE}`);

  return {
    siteUrl,
    basePath: new URL(siteUrl).pathname,
    buildDate,
    year: buildDate.getUTCFullYear(),
    name: "Steph's Referral Codes",
    shortName: 'Steph’s Referrals',
    author: 'Stephan Pieri',
    locale: 'en-GB',
    ogLocale: 'en_GB',
    tagline: 'Honest referral codes — see exactly what you get, and what I get.',
    repoUrl: 'https://github.com/TheStephLab/IGAC',
    theme: { light: '#faf8f5', dark: '#121116', accent: '#0d6b5c' },
    /** Optional custom domain written to CNAME for GitHub Pages (e.g. "referrals.example.com"). */
    cname: env.CNAME || '',
  };
};
