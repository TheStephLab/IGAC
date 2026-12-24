import { normaliseSiteUrl } from './lib/url.js';

const DEFAULT_SITE_URL = 'http://localhost:8080/';

/** The live site. `npm run build -- --production` (and `npm run deploy`) build for this unless SITE_URL is set. */
export const PRODUCTION_SITE_URL = 'https://igac.co.uk/';

/**
 * Site-wide settings. `SITE_URL` (e.g. https://igac.co.uk/, or a sub-path such as https://example.github.io/IGAC/)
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
    name: 'I Get A Cut',
    shortName: 'I Get A Cut',
    author: 'Stephan Pieri',
    locale: 'en-GB',
    ogLocale: 'en_GB',
    tagline: 'Honest referral codes — see exactly what you get, and what I get.',
    repoUrl: 'https://github.com/TheStephLab/IGAC',
    theme: { light: '#faf8f5', dark: '#121116', accent: '#0d6b5c' },
    /** Cookieless click analytics beacon — on only for the production Cloudflare deploy (ANALYTICS=1). */
    analytics: env.ANALYTICS === '1',
  };
};
