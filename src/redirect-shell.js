import { normaliseSiteUrl } from './lib/url.js';

const CACHE_PREFIX = 'igac-';

const escapeAttr = (value) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** Maps a built file name ("gousto/index.html") to its public URL under `siteUrl`. */
const urlFor = (siteUrl, file) => new URL(file.replace(/(^|\/)index\.html$/, '$1'), siteUrl).href;

const stub = (target) => {
  const attr = escapeAttr(target);
  return `<!doctype html>
<html lang="en-GB">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>I Get A Cut has moved</title>
<link rel="canonical" href="${attr}">
<script>location.replace(${JSON.stringify(target)} + location.search + location.hash)</script>
<meta http-equiv="refresh" content="0; url=${attr}">
<p>I Get A Cut has moved to <a href="${attr}">${attr}</a>.</p>
`;
};

const notFound = (base, to) => `<!doctype html>
<html lang="en-GB">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>I Get A Cut has moved</title>
<script>
  const base = ${JSON.stringify(base)};
  const rest = location.pathname.startsWith(base) ? location.pathname.slice(base.length) : '';
  location.replace(new URL(rest + location.search + location.hash, ${JSON.stringify(to)}).href);
</script>
<p>I Get A Cut has moved to <a href="${escapeAttr(to)}">${escapeAttr(to)}</a>.</p>
`;

// Replaces the old offline-first worker so returning visitors are not stuck on cached pages.
const serviceWorker = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('${CACHE_PREFIX}')).map((k) => caches.delete(k)));
      await self.clients.claim();
      await self.registration.unregister();
      for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url).catch(() => {});
    })(),
  );
});
`;

/**
 * Builds the files left behind on the old host after the site moves: a redirect stub for every page
 * (canonical + instant redirect, which search engines treat as a permanent move), a 404 page that
 * forwards any other path, and a service worker that clears the old offline cache.
 *
 * @param {{ pages: string[], from: string, to: string }} options built HTML file names and both site URLs
 * @returns {Map<string, string>} file name → contents
 */
export const redirectShell = ({ pages, from, to }) => {
  const oldSite = normaliseSiteUrl(from);
  const newSite = normaliseSiteUrl(to);
  if (oldSite === newSite) throw new Error('The old and new site URLs must differ');

  const files = new Map();
  for (const page of pages) {
    if (page !== '404.html') files.set(page, stub(urlFor(newSite, page)));
  }
  files.set('404.html', notFound(new URL(oldSite).pathname, newSite));
  files.set('sw.js', serviceWorker);
  return files;
};
