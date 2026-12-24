(() => {
  const live = document.getElementById('live');
  const announce = (message) => {
    if (!live) return;
    live.textContent = '';
    requestAnimationFrame(() => { live.textContent = message; });
  };

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const field = document.createElement('textarea');
      field.value = text;
      field.setAttribute('readonly', '');
      field.className = 'sr-only';
      document.body.append(field);
      field.select();
      const ok = document.execCommand('copy');
      field.remove();
      return ok;
    }
  };

  for (const button of document.querySelectorAll('button[data-copy]')) button.hidden = false;
  for (const element of document.querySelectorAll('[data-enhance]')) element.hidden = false;

  // Theme: the <head> boot script has already applied any saved choice before first paint; this keeps the
  // switch, the browser chrome colour (theme-color) and other open tabs in step with it.
  const root = document.documentElement;
  const themeColours = [...document.querySelectorAll('meta[name="theme-color"]')].map((meta) => ({ meta, colour: meta.content }));
  const savedTheme = () => {
    try {
      return localStorage.getItem('theme') || 'system';
    } catch {
      return 'system';
    }
  };
  const applyTheme = (choice) => {
    if (choice === 'light' || choice === 'dark') root.dataset.theme = choice;
    else delete root.dataset.theme;
    const forced = themeColours.find(({ meta }) => root.dataset.theme && meta.media.includes(root.dataset.theme));
    for (const { meta, colour } of themeColours) meta.content = forced ? forced.colour : colour;
    for (const radio of document.querySelectorAll('[data-theme-switch] input')) radio.checked = radio.value === (root.dataset.theme || 'system');
  };
  applyTheme(savedTheme());
  document.querySelector('[data-theme-switch]')?.addEventListener('change', (event) => {
    const choice = event.target.value;
    try {
      if (choice === 'system') localStorage.removeItem('theme');
      else localStorage.setItem('theme', choice);
    } catch {}
    applyTheme(choice);
  });
  addEventListener('storage', (event) => {
    if (event.key === 'theme' || event.key === null) applyTheme(savedTheme());
  });

  // The mobile menu is a native popover; close it once a link is chosen (in-page anchors wouldn't otherwise).
  const menu = document.getElementById('site-menu');
  menu?.addEventListener('click', (event) => {
    if (event.target.closest('a') && menu.hidePopover && menu.matches(':popover-open')) menu.hidePopover();
  });

  // Mobile sticky CTA: shown only once every in-page CTA has scrolled out of view above the viewport.
  const sticky = document.querySelector('[data-sticky-cta]');
  const anchors = [...document.querySelectorAll('[data-cta]')];
  if (sticky && anchors.length && 'IntersectionObserver' in window) {
    const visible = new Set();
    const update = () => {
      const passed = visible.size === 0 && anchors[0].getBoundingClientRect().bottom < 0;
      if (passed) sticky.dataset.show = '';
      else delete sticky.dataset.show;
    };
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      update();
    });
    for (const anchor of anchors) observer.observe(anchor);
    sticky.hidden = false;
  }

  /* @search-lib — build.js inlines normaliseSearch, isNearMatch and scoreSearch from src/lib/search.js here. */

  const searchBox = document.querySelector('[data-search-list]');
  const list = searchBox && document.getElementById(searchBox.dataset.searchList);
  const input = searchBox?.querySelector('input[type="search"]');
  if (list && input) {
    const items = [...list.children];
    const count = document.querySelector('[data-search-count]');
    const allText = count?.textContent;
    const empty = document.querySelector('[data-search-empty]');
    const offers = (n) => `${n} offer${n === 1 ? '' : 's'}`;
    let announceTimer;

    const run = ({ syncUrl = true, announceNow = false } = {}) => {
      const query = input.value.trim();
      const ranked = items
        .map((item, index) => ({ item, index, score: scoreSearch(query, item.dataset.name, item.dataset.terms) }))
        .sort((a, b) => b.score - a.score || a.index - b.index);
      let shown = 0;
      for (const { item, score } of ranked) {
        item.hidden = score === 0;
        if (score > 0) shown++;
      }
      list.append(...ranked.map((r) => r.item));
      if (count) count.textContent = query ? `${shown} of ${offers(items.length)}` : allText;
      if (empty) {
        empty.hidden = shown > 0;
        empty.querySelector('[data-search-term]').textContent = query;
      }
      if (syncUrl) {
        const url = new URL(location.href);
        if (query) url.searchParams.set('q', query);
        else url.searchParams.delete('q');
        history.replaceState(history.state, '', url);
      }
      clearTimeout(announceTimer);
      if (query) {
        const message = shown ? `${offers(shown)} found for “${query}”` : `No offers match “${query}”`;
        announceTimer = setTimeout(() => announce(message), announceNow ? 0 : 600);
      }
    };

    searchBox.hidden = false;
    input.addEventListener('input', () => run());
    searchBox.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      run({ announceNow: true });
    });
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !input.value) return;
      event.preventDefault();
      input.value = '';
      run();
    });
    empty?.querySelector('[data-search-clear]')?.addEventListener('click', () => {
      input.value = '';
      run();
      input.focus();
    });

    // "/" focuses search (unless the user is already typing somewhere).
    document.addEventListener('keydown', (event) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      const target = event.target;
      if (target instanceof Element && (target.closest('input, textarea, select') || target.isContentEditable)) return;
      event.preventDefault();
      input.focus();
      input.select();
    });

    // Header "Search" links focus the box in place rather than just jumping to it.
    document.addEventListener('click', (event) => {
      const link = event.target.closest('a[href$="#search"]');
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      input.focus();
    });

    const initial = new URLSearchParams(location.search).get('q');
    if (initial) {
      input.value = initial;
      run({ syncUrl: false });
    }
    // Defer until after load: the browser's own scroll-to-#search would otherwise reset focus.
    if (location.hash === '#search') {
      const focusSearch = () => setTimeout(() => input.focus(), 0);
      if (document.readyState === 'complete') focusSearch();
      else addEventListener('load', focusSearch, { once: true });
    }
  }

  document.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-copy]');
    if (!button) return;
    const ok = await copyText(button.dataset.copy);
    announce(ok ? `${button.dataset.what || 'Text'} copied to clipboard` : 'Copy failed — please copy it manually');
    if (!ok) return;
    // Keep the original markup (it contains screen-reader-only context) across repeat clicks.
    button.original ??= button.innerHTML;
    clearTimeout(button.resetTimer);
    button.dataset.copied = '';
    button.textContent = 'Copied ✓';
    button.resetTimer = setTimeout(() => {
      delete button.dataset.copied;
      button.innerHTML = button.original;
    }, 2000);
  });

  const base = document.documentElement.dataset.base || '/';

  // Cookieless, aggregate analytics: a page view plus offer clicks/copies, nothing that identifies you.
  // Global Privacy Control turns it off entirely.
  const beacon = document.documentElement.dataset.beacon;
  if (beacon && navigator.sendBeacon && !navigator.globalPrivacyControl) {
    const send = (data) => navigator.sendBeacon(beacon, JSON.stringify({ ...data, p: location.pathname }));
    const view = () => send({ e: 'view', r: document.referrer, s: new URLSearchParams(location.search).get('utm_source') || '' });
    // Speculation rules may prerender pages that are never opened — count them only once they are shown.
    if (document.prerendering) document.addEventListener('prerenderingchange', view, { once: true });
    else view();
    const track = (event) => {
      const target = event.target.closest('[data-offer]');
      if (target && (event.type === 'click' || event.button === 1)) {
        send({ e: target.matches('button') ? 'copy' : 'click', o: target.dataset.offer });
      }
    };
    document.addEventListener('click', track, { capture: true });
    document.addEventListener('auxclick', track, { capture: true });
  }

  const secure = location.protocol === 'https:' || location.hostname === 'localhost';
  if ('serviceWorker' in navigator && secure) {
    addEventListener('load', () => navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {}));
  }
})();
