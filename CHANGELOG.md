# Changelog

All notable changes to I Get A Cut are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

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
