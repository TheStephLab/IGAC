# IGAC — I Get A Cut

My personal referral codes, with full transparency on what you get and what I get.

A tiny, fast, static site: every offer gets its own SEO-optimised page, and every page is plain pre-rendered HTML with no frameworks, cookies or trackers.

## What you get out of the box

- **Pre-rendered HTML** for the home page, one page per service (`/gousto/`, `/monzo/` …), a privacy & cookie policy (`/privacy/`) and a 404 page. Each page inlines its critical CSS, so it is ~8 kB gzipped and needs no render-blocking requests.
- **SEO**:
  - unique titles kept to about 60 characters and sentence-aware descriptions of about 160 characters, generated from the data
  - canonical and hreflang tags, Open Graph and Twitter cards
  - per-page 1200×630 social images, rendered at build time
  - JSON-LD (`WebSite`, `Person`, `CollectionPage`/`ItemList`, `FAQPage`, `BreadcrumbList`, `HowTo`)
  - `sitemap.xml` with `lastmod`, plus `robots.txt` and `llms.txt`
- **Compliance**:
  - referral links use `rel="sponsored"`
  - every offer shows "You get" next to "I get", with a last-checked date
  - a privacy & cookie policy (no cookies here; providers apply their own), which some programmes, such as TopCashback, require before you promote a link on your own site. Update `PRIVACY_UPDATED` in `src/templates/pages.js` whenever you change its wording.
- **QR codes**: every offer page has a QR code for its referral link, so desktop visitors can open it on their phone. The codes are generated at build time as inline SVG, with no runtime JavaScript. They use error-correction level H, rounded finder eyes, ink tinted with the brand colour (darkened to at least 7:1 contrast on white) and the brand logo in the centre. A test scans every shipped code with jsQR to confirm it decodes to the exact referral URL.
- **Performance & resilience**:
  - a hash-based Content Security Policy
  - Speculation Rules prerendering for instant navigation
  - an installable PWA manifest
  - a service worker that serves network-first pages and keeps the site working offline
- **Accessibility**:
  - semantic landmarks and a skip link
  - visible focus styles
  - WCAG-checked brand contrast
  - screen-reader announcements when you copy a code
  - support for reduced motion and light/dark mode
- **Search**: instant, offline, client-side search of every offer (see below).

## Search

The home page and 404 page have a search box that filters and ranks the offer cards as you type. The search is progressive enhancement: without JavaScript, the full list is shown and the box stays hidden.

- **What it searches**: the name, slug, category, tagline, summary, the "You get" and "I get" headlines, the code and `keywords`. At build time these are normalised into a `data-terms` attribute on each card, so no search index has to be downloaded. To make an offer findable by a term that isn't in its copy (e.g. "sell my car"), add it to `keywords`.
- **Ranking**: matches in the name rank highest. Word prefixes ("oct" → Octopus), accents, typos ("montzo" → Monzo) and filler words ("best referral code for…") are all handled.
- **Shortcuts**:
  - press <kbd>/</kbd> to focus the box and <kbd>Esc</kbd> to clear it
  - the header "Search" link jumps to it from any page
- **Shareable**: the query is mirrored to `?q=`, so `/?q=vpn` deep-links to the results. The homepage advertises this to search engines as a `WebSite` `SearchAction`.

The ranking logic lives in [`src/lib/search.js`](src/lib/search.js) and is unit-tested in Node. The build inlines the same functions into the page script, so the tests and the browser run identical code.

## Adding a referral

Add an object to [`src/referrals.js`](src/referrals.js). The file documents every field, and the build validates them, so a typo fails loudly instead of shipping a broken page. The minimum you need:

```js
{
  slug: 'new-service',             // becomes /new-service/
  name: 'New Service',
  category: 'Banking',
  tagline: 'One-line pitch shown on the card',
  summary: 'One or two sentences about the service.',
  about: 'A longer paragraph for the detail page.',
  url: 'https://example.com/r/MYCODE', // the referral link
  website: 'https://example.com',
  code: 'MYCODE',                  // optional — omit if the link is all that is needed
  brandColor: '#123456',
  youGet: { headline: '£20 bonus', detail: 'How the new customer qualifies.' },
  iGet: { headline: '£20 bonus', detail: 'What I receive and when.' },
  steps: ['Open my link', 'Sign up', '…'],
  terms: ['New customers only', '…'],
  faqs: [{ q: 'Question?', a: 'Answer.' }],
  lastChecked: '2026-12-23',       // keep this honest — it is shown on the page
  keywords: ['optional', 'extra keywords'], // also boosts on-site search
  titleHook: 'Short Title Hook',   // optional; used if the headline makes the title too long
}
```

Commit and push to `main`, and the site rebuilds and deploys itself.

### Logos

Put the brand's square app icon at `src/assets/logos/<slug>.png` (or `.jpg` / `.svg`). Ideally use the brand's own `apple-touch-icon` at 144–180 px and under about 8 kB. The build:
- copies the icon to `/logos/` and precaches it for offline use
- shows it on the card, the detail page, the QR code and the Open Graph image
- lists it as the brand's `logo` in JSON-LD

If a referral has no logo, the build warns and falls back to a lettered tile in `brandColor`. Pick `brandColor` from the logo so the page tint matches the brand. Logos are trademarks of their owners and are shown only to identify each service.

## Scripts

| Command | What it does |
| --- | --- |
| `npm ci` | Install the one dev dependency (`@resvg/resvg-js`, which renders social images). |
| `npm test` | Unit tests plus a full build smoke test (links, metadata, CSP hashes, sitemap, PWA). |
| `npm run build` | Build to `dist/`. Set `SITE_URL` for canonical URLs (default `http://localhost:8080/`). |
| `npm run serve` | Serve `dist/` the way GitHub Pages does, including the 404 page. |
| `npm start` | Build, then serve. |

To preview with the GitHub Pages sub-path locally, build and serve with the same `SITE_URL`:

```sh
SITE_URL=http://localhost:8080/IGAC/ npm start
```

## Deploying

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) tests, builds and deploys to GitHub Pages:
- on every push to `main`
- on manual dispatch
- monthly, so the year in page titles stays current

1. In **Settings → Pages**, set **Source** to **GitHub Actions** (once).
2. Push to `main`.

**Custom domain (recommended for SEO):** add the repository variables `SITE_URL` (e.g. `https://referrals.example.com/`) and `CNAME` (e.g. `referrals.example.com`) under **Settings → Secrets and variables → Actions → Variables**. Then point the domain's DNS at GitHub Pages.

**Search engines:** crawlers only read `robots.txt` at the root of a domain, so on the default `thestephlab.github.io/IGAC/` URL, submit `…/IGAC/sitemap.xml` directly in Google Search Console and Bing Webmaster Tools. With a custom domain, `robots.txt` works as normal.

## Project layout

```
src/
  referrals.js        ← the data (edit this)
  config.js           site name, author, theme, env handling
  build.js            renders pages, images, sitemap, manifest, service worker
  lib/                html escaping, SEO, search, QR, URL, colour, minify, validation helpers
  templates/          layout, page and component templates, social image SVGs
  assets/             styles.css, client.js, sw.js (template)
  assets/logos/       one square brand icon per referral slug
scripts/              build and local preview server
test/                 node:test suites
```

## Disclosure

Every link on the site is my personal referral link. Offers are set by each provider, change over time, and are always confirmed on the provider's own site before you sign up.

## Changelog

See [CHANGELOG.md](CHANGELOG.md). To cut a release, move the `Unreleased` entries under a new version heading, bump `version` in `package.json`, then tag and publish it (for example `gh release create v1.1.0`) with notes linking back to the changelog.
