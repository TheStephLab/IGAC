import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { redirectShell } from '../src/redirect-shell.js';

const FROM = 'https://thestephlab.github.io/IGAC/';
const TO = 'https://igac.example.workers.dev/';
const pages = ['index.html', 'gousto/index.html', 'privacy/index.html', '404.html', 'offline.html'];

describe('redirectShell', () => {
  const files = redirectShell({ pages, from: FROM, to: TO });

  it('replaces every page with a stub that points search engines and people at the new URL', () => {
    const cases = { 'index.html': TO, 'gousto/index.html': `${TO}gousto/`, 'privacy/index.html': `${TO}privacy/`, 'offline.html': `${TO}offline.html` };
    for (const [file, target] of Object.entries(cases)) {
      const doc = files.get(file);
      assert.ok(doc, file);
      assert.ok(doc.includes(`<link rel="canonical" href="${target}">`), file);
      assert.ok(doc.includes(`<meta http-equiv="refresh" content="0; url=${target}">`), file);
      assert.ok(doc.includes(`<a href="${target}">`), file);
      assert.ok(doc.includes(`location.replace(${JSON.stringify(target)} + location.search + location.hash)`), file);
      assert.ok(!/noindex/.test(doc), `${file} must stay crawlable so the redirect is followed`);
    }
  });

  it('forwards unknown paths from the 404 page, keeping the path below the old base', () => {
    const doc = files.get('404.html');
    assert.ok(doc.includes('<meta name="robots" content="noindex">'));
    assert.ok(doc.includes(`const base = ${JSON.stringify('/IGAC/')}`));
    assert.ok(doc.includes(`new URL(rest + location.search + location.hash, ${JSON.stringify(TO)})`));
  });

  it('ships a service worker that removes the old offline caches and unregisters itself', () => {
    const sw = files.get('sw.js');
    assert.match(sw, /k\.startsWith\('igac-'\)/);
    assert.match(sw, /registration\.unregister\(\)/);
    assert.ok(!/addEventListener\('fetch'/.test(sw), 'must not intercept requests');
  });

  it('only emits the stubs, the 404 page and the service worker', () => {
    assert.deepEqual([...files.keys()].sort(), [...pages, 'sw.js'].sort());
  });

  it('escapes targets and rejects unsafe or identical URLs', () => {
    const odd = redirectShell({ pages: ['a"b/index.html'], from: FROM, to: TO }).get('a"b/index.html');
    assert.ok(odd.includes('href="https://igac.example.workers.dev/a%22b/"'));
    assert.throws(() => redirectShell({ pages, from: FROM, to: 'javascript:alert(1)' }), /http/);
    assert.throws(() => redirectShell({ pages, from: FROM, to: FROM }), /differ/);
  });
});
