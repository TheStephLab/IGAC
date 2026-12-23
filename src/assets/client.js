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
  const secure = location.protocol === 'https:' || location.hostname === 'localhost';
  if ('serviceWorker' in navigator && secure) {
    addEventListener('load', () => navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {}));
  }
})();
