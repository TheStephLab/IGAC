import { readFileSync } from 'node:fs';

/**
 * Referral catalogue — the single source of truth for the site lives in src/data/referrals.json.
 *
 * It is plain JSON so the daily offer checker (scripts/check-offers.js) can update rewards safely.
 * To add a service, append an object with the same shape. The build validates every field
 * (see src/lib/validate.js) and generates a dedicated, SEO-optimised page at /<slug>/,
 * a homepage card, sitemap entry, structured data and a social share image.
 *
 * Offers change often: keep `lastChecked` honest and prefer "shown at sign-up" wording
 * over hard numbers unless the provider publishes them.
 *
 * @typedef {{ headline: string, detail: string }} Reward
 * @typedef {{ q: string, a: string }} Faq
 * @typedef {{
 *   slug: string, name: string, category: string, tagline: string,
 *   summary: string, about: string, url: string, website: string, code?: string,
 *   brandColor: string, youGet: Reward, iGet: Reward, steps: string[], terms: string[],
 *   faqs: Faq[], lastChecked: string, keywords?: string[], titleHook?: string, seoTitle?: string, seoDescription?: string,
 *   sources?: string[],
 * }} Referral
 *
 * `titleHook` is a short (≲25 chars) version of `youGet.headline` for the page title, used when the
 * headline would push the title past ~60 characters. `seoTitle`/`seoDescription` override everything.
 * `sources` lists the official pages (https) the offer checker reads to confirm the current rewards;
 * it defaults to the referral `url`.
 */

export const DATA_FILE = new URL('./data/referrals.json', import.meta.url);

/** @type {Referral[]} */
export const referrals = JSON.parse(readFileSync(DATA_FILE, 'utf8'));
