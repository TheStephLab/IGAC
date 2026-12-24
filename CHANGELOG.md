# Changelog

All notable changes to I Get A Cut are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Mobile header: a single row with the brand, a search icon and a menu button. The nav links and theme switch open in a native `popover` sheet, which closes on Escape, an outside tap or choosing a link. Browsers without popover support keep the inline layout.

- Every offer now states an exact reward ("50% off your first box", "£15 in Vinted vouchers"). The validator rejects hedged or catch-all wording such as "up to", "around" or "discount on your first box", and the daily checker's prompt asks for exact figures.
- On offer cards, the Copy / Copy link button sits on its own line beneath the code.
- Better mobile layout: a sticky frosted header, a single-line eyebrow badge, tighter spacing, more compact cards with full-width action buttons, comparison tables that stack into cards, larger tap targets, and `content-visibility` on card grids.

### Removed

- Airbnb. It has no fixed referral reward, and its terms don't allow referral links on commercial sites. `/airbnb/` now 301-redirects to `/sell-and-earn/` through a generated `_redirects` file.

### Added

- The site now lives at **<https://igac.co.uk/>**. It's served by a Cloudflare Worker with static assets (`wrangler.jsonc`), with security and cache headers generated into `_headers`. `www.igac.co.uk` 301-redirects to the apex through a tiny second Worker (`wrangler.www.jsonc`).
- The old GitHub Pages address now hosts a redirect shell (`npm run build:redirect-shell`). Every page carries a canonical link and an instant redirect to igac.co.uk, the 404 page forwards any other path, and a replacement service worker clears the old offline cache.
- Cookieless, first-party click analytics. A `sendBeacon` call records views, offer clicks and code copies, and honours Global Privacy Control. The Worker drops bots and cross-origin requests, rate-limits in memory, and stores only daily aggregate counters in Cloudflare D1. `npm run stats` prints a private report with click-through rates, traffic sources and estimated earnings per offer.
- Cloudflare Worker Previews for pull requests, with the URL commented on the PR and the preview deleted on close.
- A private analytics dashboard at `/stats/`, behind Cloudflare Access (the Worker also verifies the Access token itself). It shows totals, a daily chart, clicks per offer with estimated earnings, traffic sources, devices and countries, plus a timestamped log of the latest clicks and copies with a CSV export. It has no JavaScript and is never cached or indexed. Configure it with the `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` Worker variables.
- A timestamped click log: each offer click or code copy is stored with its time, offer, page, country and device type (`migrations/0002_events.sql`). The owner's own clicks are skipped while signed in to Access.
- A light / dark / system theme switcher in the header. It follows the system setting by default, remembers a choice per device and is applied before first paint.
- Naked Wines (£80 off your first case), in the renamed "Food, drink & pets" hub.
- Six new offers: Milk & More, Bloom & Wild, Thortful, Bunches, Truespeed and Myracle, plus a new "Flowers & gifts" hub.
- Topic hub pages (`/money/`, `/home-and-utilities/`, `/food-and-pets/`, `/sell-and-earn/`) and a TopCashback vs Quidco comparison, defined in `src/data/hubs.json`. Every offer belongs to one hub, and hubs are linked from the home page, breadcrumbs and every footer.
- A reward-changes log (`/changes/`) and Atom feed (`changes.xml`), plus "Latest reward changes" on the home page.
- A dated reward history, "last changed" date and trust line on each offer page. The daily offer check records `lastChanged` and `history` automatically, and the sitemap's `lastmod` now uses `lastChanged`.
- An offer "receipt" design: brand-tinted paper with a torn edge, dotted leaders and a cut-here code, set in the self-hosted Young Serif display font.
- A sticky "Get offer" bar on phones, shown once the main CTA scrolls out of view.
- Hub tests, feed tests and validation for hubs and history.
- Daily offer check (`.github/workflows/check-offers.yml`). It reads each provider's own pages and uses GitHub Copilot CLI (billed to the owner's Copilot plan, no secrets) to confirm or update the "You get" / "I get" rewards and the text that depends on them. Vetted changes ship through an auto-merged pull request and a redeploy. Rejected or unverifiable results, and offers not confirmed for 60 days, are tracked in an `offer-check` issue.
- Optional `sources` field on each referral, listing the official pages the offer check reads.
- CI workflow that tests and builds every pull request to `main`.

### Changed

- The privacy policy now describes the anonymous visit and click counts, the anonymous click log and the theme preference stored on your device, and names Cloudflare as the host.
- `robots.txt` now keeps Googlebot-Image out of the whole site and disallows `/stats/` for all crawlers.
- Deploys go to Cloudflare instead of GitHub Pages. The `CNAME` repository variable is no longer used.
- Logos are resized to 96 px and 144 px WebP with `srcset`, cutting their weight by 60–75%.
- The service worker precaches only the app shell. Logos and the font are cached in the background, and skipped when Save-Data is on.
- Titles and descriptions are rewritten around search intent (for example "Gousto Referral Code: 65% Off First Box (December 2026)").
- The tap targets on footer and breadcrumb links are larger, and the offer hero and receipt are tighter on phones, so the CTA sits above the fold.
- Referral data moved from `src/referrals.js` to `src/data/referrals.json`, so it can be updated automatically. `src/referrals.js` now loads and documents it.
- GitHub Actions bumped to their Node 24 releases.

### Fixed

- Breadcrumb items now share a baseline, so "Home" lines up with the separator and the current page.

### Removed

- The `WebSite` `SearchAction` structured data, which Google no longer uses.

## [1.0.0] - 2026-12-23

The first public release of I Get A Cut, live at <https://thestephlab.github.io/IGAC/>.

### Added

- 13 referral offers, each on its own SEO-optimised page, showing what you get next to what I get:
  - Airbnb, AirVPN, AJ Bell, Butternut Box, Fusion Fibre Group, Gousto, Lloyds Bank, Monzo, Motorway, Octopus Energy, Quidco, TopCashback and Vinted.
- Pre-rendered static HTML with inlined critical CSS, no frameworks, cookies or trackers.
- SEO metadata:
  - titles and descriptions sized for search results
  - canonical URLs, Open Graph and Twitter cards
  - per-offer social images rendered at build time
  - JSON-LD structured data
  - `sitemap.xml`, `robots.txt` and `llms.txt`
- Official brand logos, with each offer page tinted in the brand's colours.
- Instant, typo-tolerant, offline search across every offer, with a `/` keyboard shortcut.
- A QR code on every offer page, tinted with the brand colour and showing the logo. A test scans each one to confirm it opens the exact referral link.
- A privacy and cookie policy page.
- An installable PWA with a service worker, so the site works offline.
- A hash-based Content Security Policy and Speculation Rules prerendering.
- Accessibility features:
  - semantic landmarks and a skip link
  - visible focus styles and WCAG-checked brand contrast
  - screen-reader announcements when copying a code
  - reduced-motion support and light/dark mode
- A GitHub Actions workflow that tests, builds and deploys to GitHub Pages on every push to `main`, and rebuilds monthly.

[Unreleased]: https://github.com/TheStephLab/IGAC/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/TheStephLab/IGAC/releases/tag/v1.0.0
