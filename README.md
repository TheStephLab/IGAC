# IGAC — I Get A Cut

My personal referral codes, with full transparency on what you get and what I get.

Live at **<https://igac.co.uk/>**. A tiny, fast, static site served from Cloudflare's edge: every offer gets its own SEO-optimised page, and every page is plain pre-rendered HTML with no frameworks, cookies or third-party trackers. A few lines of first-party code count anonymous visits and offer clicks (see [Analytics](#analytics)).

## What you get out of the box

- **Pre-rendered HTML** for:
  - the home page
  - one page per service (`/gousto/`, `/monzo/` …)
  - topic hubs (`/money/`, `/food-and-pets/` …) and head-to-head comparisons (`/topcashback-vs-quidco/`)
  - a reward-changes log (`/changes/`)
  - a privacy & cookie policy (`/privacy/`) and a 404 page

  Each page inlines its critical CSS, so it needs no render-blocking requests.
- **SEO**:
  - unique titles kept to about 60 characters and sentence-aware descriptions of about 160 characters, generated from the data
  - canonical and hreflang tags, Open Graph and Twitter cards
  - per-page 1200×630 social images, rendered at build time
  - JSON-LD (`WebSite`, `Person`, `CollectionPage`/`ItemList`, `FAQPage`, `BreadcrumbList`, `HowTo`)
  - `sitemap.xml` with `lastmod` set to when each offer's rewards last changed, plus `llms.txt`
  - `robots.txt` that allows everything except the private `/stats/` dashboard, and keeps Googlebot-Image out entirely (so images don't appear in Google Images)
  - topic hubs and comparisons that interlink every offer, linked from every footer
  - an Atom feed of reward changes (`changes.xml`), advertised on every page
- **Compliance**:
  - referral links use `rel="sponsored"`
  - every offer shows "You get" next to "I get", with last-checked and last-changed dates and a dated reward history
  - a privacy & cookie policy (no cookies here; providers apply their own), which some programmes, such as TopCashback, require before you promote a link on your own site. Update `PRIVACY_UPDATED` in `src/templates/pages.js` whenever you change its wording.
- **QR codes**: every offer page has a QR code for its referral link, so desktop visitors can open it on their phone. The codes are generated at build time as inline SVG, with no runtime JavaScript. They use error-correction level H, rounded finder eyes, ink tinted with the brand colour (darkened to at least 7:1 contrast on white) and the brand logo in the centre. A test scans every shipped code with jsQR to confirm it decodes to the exact referral URL.
- **Design**: each offer is a brand-tinted "receipt" (you get / I get, a cut-here code and the CTA) set in a self-hosted [Young Serif](https://github.com/noirblancrouge/YoungSerif) display face. On phones, a sticky "Get offer" bar appears once you scroll past the receipt.
- **Performance & resilience**:
  - a hash-based Content Security Policy
  - Speculation Rules prerendering for instant navigation
  - logos resized to 96/144 px WebP with `srcset`, and a 21 kB WOFF2 display font that is preloaded with `font-display: optional` and a metric-matched fallback, so it never shifts the layout
  - an installable PWA manifest
  - a service worker that serves network-first pages and keeps the site working offline. It precaches only the shell; logos and the font are cached too unless the visitor has Save-Data on.
- **Accessibility**:
  - semantic landmarks and a skip link
  - visible focus styles
  - WCAG-checked brand contrast
  - screen-reader announcements when you copy a code
  - support for reduced motion
  - a light / dark / system theme switcher in the header. It follows the system setting by default, remembers a choice per device in `localStorage`, and is applied by a tiny inline script before first paint, so there's no flash of the wrong theme.
- **Search**: instant, offline, client-side search of every offer (see below).

## Search

The home page and 404 page have a search box that filters and ranks the offer cards as you type. The search is progressive enhancement: without JavaScript, the full list is shown and the box stays hidden.

- **What it searches**: the name, slug, category, tagline, summary, the "You get" and "I get" headlines, the code and `keywords`. At build time these are normalised into a `data-terms` attribute on each card, so no search index has to be downloaded. To make an offer findable by a term that isn't in its copy (e.g. "sell my car"), add it to `keywords`.
- **Ranking**: matches in the name rank highest. Word prefixes ("oct" → Octopus), accents, typos ("montzo" → Monzo) and filler words ("best referral code for…") are all handled.
- **Shortcuts**:
  - press <kbd>/</kbd> to focus the box and <kbd>Esc</kbd> to clear it
  - the header "Search" link jumps to it from any page
- **Shareable**: the query is mirrored to `?q=`, so `/?q=vpn` deep-links to the results. (Google retired the sitelinks search box in 2024, so the site no longer advertises a `SearchAction`.)

The ranking logic lives in [`src/lib/search.js`](src/lib/search.js) and is unit-tested in Node. The build inlines the same functions into the page script, so the tests and the browser run identical code.

## Adding a referral

Add an object to [`src/data/referrals.json`](src/data/referrals.json). [`src/referrals.js`](src/referrals.js) documents every field, and the build validates them, so a typo fails loudly instead of shipping a broken page. The minimum you need (shown with comments; the real file is plain JSON):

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
  lastChanged: '2026-12-23',       // when You get / I get last changed (drives sitemap lastmod)
  history: [{ date: '2026-12-23', youGet: '£20 bonus', iGet: '£20 bonus' }], // newest first; [0] matches the headlines
  keywords: ['optional', 'extra keywords'], // also boosts on-site search
  titleHook: 'Short Title Hook',   // optional; used if the headline makes the title too long
  sources: ['https://example.com/refer-a-friend'], // optional; official pages the daily offer check reads
}
```

The `category` must belong to a hub in [`src/data/hubs.json`](src/data/hubs.json). The build fails until it does, so every offer is reachable from a topic page. When you change a headline by hand, add a new entry to the front of `history` and update `lastChanged`; the offer check does this for you.

Open a pull request to `main`. When it merges, the site rebuilds and deploys itself.

### Topic hubs and comparisons

[`src/data/hubs.json`](src/data/hubs.json) defines:
- `hubs`: topic pages such as `/money/`. Each one lists the `categories` it covers and has its own `h1`, `intro` and `faqs`. Every referral category must be in exactly one hub.
- `comparisons`: head-to-head pages such as `/topcashback-vs-quidco/`, naming two `offers` (by slug), the `hub` they belong to, an `intro` and `faqs`.

Slugs must be unique across hubs, comparisons and offers, and must not clash with the build's own paths (`privacy`, `changes`, `og`, `icons`, `logos`, `fonts`). Validation catches all of this at build time.

### Logos

Put the brand's square app icon at `src/assets/logos/<slug>.png` (or `.jpg` / `.webp` / `.svg`). Ideally use the brand's own `apple-touch-icon` at 144–180 px. The build:
- converts raster icons to 96 px and 144 px WebP and serves them with `srcset` (SVGs are copied as-is)
- caches them for offline use, unless the visitor has Save-Data on
- shows them on the card, the detail page, the QR code and the Open Graph image
- lists the 144 px version as the brand's `logo` in JSON-LD

If a referral has no logo, the build warns and falls back to a lettered tile in `brandColor`. Pick `brandColor` from the logo so the page tint matches the brand. Logos are trademarks of their owners and are shown only to identify each service.

## Scripts

| Command | What it does |
| --- | --- |
| `npm ci` | Install the dev dependencies (`@resvg/resvg-js` renders social images, `sharp` resizes logos, `playwright` is used only by the offer check). |
| `npm test` | Unit tests plus a full build smoke test (links, metadata, CSP hashes, sitemap, feed, hubs, PWA). |
| `npm run build` | Build to `dist/`. Set `SITE_URL` for canonical URLs (default `http://localhost:8080/`). Add `-- --production` to build for `https://igac.co.uk/` with the analytics beacon on. |
| `npm run serve` | Serve `dist/` locally, including the 404 page. |
| `npm start` | Build, then serve. |
| `npm run check-offers -- --dry-run` | Run the daily offer check locally and print the report (see below). |
| `npm run stats` | Print the private click and earnings report (see [Analytics](#analytics)). |
| `npm run deploy` | Build for production and deploy by hand (needs `npx wrangler login`). CI normally does this. |

To check that every link respects a sub-path, build and serve with one:

```sh
SITE_URL=http://localhost:8080/IGAC/ npm start
```

## Deploying

The site runs on a [Cloudflare Worker with static assets](https://developers.cloudflare.com/workers/static-assets/):
- [`wrangler.jsonc`](wrangler.jsonc) serves `dist/` on **igac.co.uk** (a Workers custom domain) and binds the analytics database.
- [`src/worker.js`](src/worker.js) handles the analytics beacon (`POST /e`) and the private [dashboard](#analytics-dashboard) (`/stats/`). Static files are served without invoking it; `run_worker_first` sends only `/e` and `/stats*` to the Worker. `dist/_headers` (generated by the build) sets the security and cache headers for static files.
- [`wrangler.www.jsonc`](wrangler.www.jsonc) deploys `igac-www`, which 301-redirects `www.igac.co.uk` to `https://igac.co.uk`.
- There is no production `workers.dev` URL, so search engines only ever see one copy of the site.

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs on every push to `main`, on manual dispatch and monthly (so the year in page titles stays current). It tests, builds, applies D1 migrations, deploys both Workers, and then replaces the old GitHub Pages site with a redirect shell. Every `thestephlab.github.io/IGAC/…` page points (canonical link plus instant redirect) to the same page on igac.co.uk, its 404 page forwards any other path, and a replacement service worker clears the old offline cache.

**Setup (once):**
1. In the Cloudflare dashboard, go to **My Profile → API Tokens → Create Token**. Use the **Edit Cloudflare Workers** template, then:
   - add **Account → D1 → Edit**
   - set **Account Resources** to your account and **Zone Resources** to `igac.co.uk`
2. Save the token as a repository secret from your own terminal: `gh secret set CLOUDFLARE_API_TOKEN` (paste it at the prompt).
3. In the `igac.co.uk` zone, turn on **SSL/TLS → Edge Certificates → Always Use HTTPS**, so `http://` requests are redirected.
4. Keep **Settings → Pages → Source** set to **GitHub Actions** so the redirect shell keeps publishing.

**Pull request previews:** [`ci.yml`](.github/workflows/ci.yml) deploys each pull request from this repository as a [Worker Preview](https://developers.cloudflare.com/workers/previews/) named `pr-<number>`, comments the URL on the PR, and deletes it when the PR closes. Previews are public but Cloudflare marks them `noindex`. They have no bindings, so they never write analytics.

**Search engines:** add `https://igac.co.uk/` as a domain property in Google Search Console and Bing Webmaster Tools and submit `https://igac.co.uk/sitemap.xml`. Keep the old GitHub Pages property too, and use Google's **Change of address** tool if it's available for it, so existing rankings move across.

## Analytics

The production build adds a cookieless, first-party beacon. It records three events with `navigator.sendBeacon`:
- `view`: a page view
- `click`: an offer button
- `copy`: a copied code or link

The beacon is skipped when the visitor sends Global Privacy Control. The Worker drops bots, other origins and malformed events, and rate-limits by IP. It then writes to the D1 database `igac-analytics`:
- a **daily aggregate counter**, keyed by day, event, offer, page, traffic source, country and device type ([`migrations/0001_daily.sql`](migrations/0001_daily.sql))
- for clicks and copies only, a **timestamped event row**: time, event, offer, page, country and device type ([`migrations/0002_events.sql`](migrations/0002_events.sql)). These are kept indefinitely.

Nothing identifying is stored: no IPs, cookies, user agents or visitor IDs. The traffic source is only the referring site's host name, or a `utm_source`. Your own clicks aren't counted while you're signed in to the dashboard (the Worker skips any beacon carrying the Cloudflare Access cookie).

### Analytics dashboard

**<https://igac.co.uk/stats/>** shows, for the last 7, 30, 90 or 365 days or all time:
- views, clicks, copies and click-through rate, with a daily chart
- clicks per offer (Monzo vs Gousto …) with page views, click-through rate and estimated earnings
- traffic sources, countries and devices
- the latest 200 clicks and copies with their exact time (UK time), offer, page, country and device, filterable by offer
- **Download CSV** of the full click log (UTC timestamps) for a spreadsheet

It works from any browser, including your phone. The page is rendered by the Worker with no JavaScript. It is only served after [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/) has signed you in, and the Worker checks Access's signed token itself, so it stays closed even if the Access app is misconfigured or deleted. Responses are `no-store`, `noindex` and never cached by the service worker, and `robots.txt` disallows `/stats/`.

**Setup (once, about 5 minutes, free):**
1. In the Cloudflare dashboard, open **Zero Trust**. The first time, pick a team name (for example `igac`) and the **Free** plan.
2. **Settings → Authentication → Login methods**: make sure **One-time PIN** is enabled (Access emails you a code; no passwords).
3. **Access → Applications → Add an application → Self-hosted**:
   - Name: `IGAC stats`. Session duration: whatever you like (for example 1 month).
   - Public hostname: domain `igac.co.uk`, path `stats`.
   - Add a policy: Action **Allow**, include **Emails** → your own email address.
   - Save, then copy the **Application Audience (AUD) Tag** from the application's overview.
4. In **Workers & Pages → igac → Settings → Variables and Secrets**, add two plain-text variables:
   - `ACCESS_TEAM_DOMAIN`: your team domain, for example `igac.cloudflareaccess.com` (shown under **Zero Trust → Settings → Team name and domain**)
   - `ACCESS_AUD`: the AUD tag from step 3

   `wrangler.jsonc` sets `keep_vars`, so deploys keep these. Until both are set, `/stats/` returns 503.
5. Visit <https://igac.co.uk/stats/>, enter your email and the PIN.

Without the dashboard, you can also query the data in **Workers & Pages → D1 → igac-analytics → Console**, for example `SELECT * FROM events ORDER BY ts DESC LIMIT 100`. The timestamped log starts from the deploy that added it; earlier activity exists only as daily counters.

### Command-line report

Run the report locally. It reads D1 with your own Cloudflare login, so the numbers never appear in public Actions logs:

```sh
npx wrangler login                     # once
npm run stats                          # last 30 days
npm run stats -- --days 7 --conversion 0.05
npm run stats -- --value monzo=5 --value airbnb=25   # value offers whose reward isn't a £ amount
npm run stats -- --json                # raw summary
```

The report shows:
- views, clicks, copies and click-through rate, overall and per offer
- the share of visits from search engines, plus top traffic sources, devices and countries
- **estimated earnings**: outbound clicks × assumed conversion rate (default 10%) × the first £ amount in each offer's "I get" headline

Clicks are not sign-ups, so treat the estimate as a rough guide. Compare it with the provider dashboards for real conversions.

## Daily offer check

[`.github/workflows/check-offers.yml`](.github/workflows/check-offers.yml) keeps **You get** and **I get** up to date without any manual approval:

1. **Check** (daily at 06:17 UTC, no write access): [`scripts/check-offers.js`](scripts/check-offers.js) opens each offer's `sources` (or its referral link) in headless Chromium and keeps only the reward-related text. It then asks [GitHub Copilot CLI](https://docs.github.com/copilot/how-tos/copilot-cli) whether each side is confirmed, changed or not stated, and asks for rewritten text when something changed. Copilot runs as a plain model in an empty folder, with every tool, MCP server and custom instruction disabled.
2. **Guard**: [`src/lib/offer-check.js`](src/lib/offer-check.js) trusts nothing the model says. It applies an offer's edits only when:
   - the model's evidence quotes appear word-for-word in the fetched pages
   - every edited field is on a whitelist of text fields (never links, codes, slugs or colours)
   - edits contain no HTML or links and stay a sensible length
   - any new figure appears in the source
   - the result still passes the build's validation

   Edits apply all-or-nothing per offer. When a headline changes, the guard also sets `lastChanged` and adds the old and new rewards to the offer's `history`, which feeds the `/changes/` page, the Atom feed and the sitemap's `lastmod`. Confirmed offers get their `lastChecked` date refreshed once a week.
3. **Publish**: when the data changed, a second job replaces only `src/data/referrals.json`, runs the tests and build, and opens a pull request with the report. It squash-merges the PR, deletes the branch and starts the deploy.
4. **Notify**: if any proposal was rejected, couldn't be verified, or an offer hasn't been confirmed for 60 days, a single issue labelled `offer-check` lists them. It closes itself once everything checks out.

**Setup (once):**
- In **Settings → Actions → General**, select **Allow GitHub Actions to create and approve pull requests**.
- The `Protect Main` ruleset must not require approvals or status checks. Pull requests made with `GITHUB_TOKEN` can't trigger other workflows, so they never get CI.
- No secrets are needed. Copilot authenticates with the workflow's own token (the `copilot-requests: write` permission), and its usage counts against **your** Copilot plan. That is about 13 short requests a day.
- Optionally, set the repository variable `OFFER_CHECK_MODEL` (**Settings → Secrets and variables → Actions → Variables**) to pin a specific Copilot model by its ID. The default is `auto`, where Copilot picks one of the models available to you.

**Day to day:**
- Run it on demand from **Actions → Check offers → Run workflow**. You can name specific slugs or tick *dry run*.
- Read the table in the run summary for every offer's result.
- To pause it, disable the workflow.
- Pushing changes to the checker on any branch other than `main` triggers a report-only trial run.
- Some providers block automated browsers or GitHub's data-centre IPs (currently Vinted, Butternut Box, TopCashback and parts of Quidco and AJ Bell). The checker uses whichever `sources` it can read. Those offers report *unknown* and stay as they are until you check them by hand or the 60-day reminder fires.

## Project layout

```
src/
  data/referrals.json ← the data (edit this; the offer check updates it too)
  data/hubs.json      topic hubs and comparison pages
  referrals.js        loads and documents the data
  config.js           site name, author, theme, env handling
  build.js            renders pages, images, feed, sitemap, manifest, _headers, service worker
  worker.js           Cloudflare Worker: the analytics beacon and the private /stats/ dashboard
  www-redirect.js     Cloudflare Worker: www.igac.co.uk → igac.co.uk
  redirect-shell.js   the "moved" pages left on GitHub Pages
  lib/                html escaping, SEO, search, QR, URL, colour, minify, validation, analytics,
                      Cloudflare Access token and dashboard helpers
  templates/          layout, page and component templates, social image SVGs
  assets/             styles.css, client.js, sw.js (template)
  assets/fonts/       Young Serif (SIL Open Font License)
  assets/logos/       one square brand icon per referral slug
migrations/           D1 schema for the analytics counters and click log
scripts/              build, local preview server, offer checker, stats report and redirect shell
test/                 node:test suites
```

## Disclosure

Every link on the site is my personal referral link. Offers are set by each provider, change over time, and are always confirmed on the provider's own site before you sign up.

## Changelog

See [CHANGELOG.md](CHANGELOG.md). To cut a release, move the `Unreleased` entries under a new version heading, bump `version` in `package.json`, then tag and publish it (for example `gh release create v1.1.0`) with notes linking back to the changelog.
