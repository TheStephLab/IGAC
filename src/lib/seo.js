import { createHash } from 'node:crypto';

/** Serialises JSON-LD so it is safe to embed inside a <script> element. */
export const serializeJsonLd = (data) =>
  JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

const escapeXml = (value) =>
  String(value).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]);

/** Builds a sitemap.xml document from `{ loc, lastmod? }` entries. */
export const buildSitemap = (entries) => {
  const urls = entries
    .map(({ loc, lastmod }) => {
      const mod = lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : '';
      return `<url><loc>${escapeXml(loc)}</loc>${mod}</url>`;
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`;
};

/** CSP source expression for an inline script/style body. */
export const cspHash = (content) => `'sha256-${createHash('sha256').update(content, 'utf8').digest('base64')}'`;

/** Truncates text to `max` characters at a word boundary, appending an ellipsis. */
export const truncate = (text, max) => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const atBoundary = /\s/.test(text[max - 1]);
  const lastSpace = cut.lastIndexOf(' ');
  const kept = atBoundary || lastSpace <= max * 0.6 ? cut : cut.slice(0, lastSpace);
  return `${kept.replace(/[\s,.;:–—-]+$/, '')}…`;
};

/** Joins whole sentences up to `max` characters so snippets never end mid-thought. */
export const fitSentences = (sentences, max) => {
  let out = '';
  for (const sentence of sentences.filter(Boolean)) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length <= max) out = next;
  }
  return out || truncate(sentences.find(Boolean) ?? '', max);
};

/** Returns the first candidate that fits within `max` characters, else the shortest. */
export const firstThatFits = (candidates, max) =>
  candidates.find((c) => c.length <= max) ?? [...candidates].sort((a, b) => a.length - b.length)[0];

const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'of', 'on', 'or', 'per', 'the', 'to', 'vs', 'via', 'with']);

/** Headline-style title case that leaves brand casing, numbers and symbols alone ("65% off your box" → "65% Off Your Box"). */
export const titleCase = (text) =>
  text
    .split(' ')
    .map((word, i) => (/^[a-z]/.test(word) && (i === 0 || !SMALL_WORDS.has(word)) ? word[0].toUpperCase() + word.slice(1) : word))
    .join(' ');

/** First clause of a hook, for tight titles ("65% off your box + more" → "65% off your box"). */
export const firstClause = (text) => text.split(/\s+[+&—–-]\s+|,\s+|;\s+/)[0].trim();

/** Atom 1.0 feed. Dates may be YYYY-MM-DD (treated as midnight UTC) or full RFC 3339 timestamps. */
export const buildAtomFeed = ({ id, title, subtitle, link, self, author, entries }) => {
  const stamp = (d) => (d.length === 10 ? `${d}T00:00:00Z` : d);
  const updated = stamp(entries.map((e) => e.updated).sort().at(-1) ?? '1970-01-01');
  const items = entries
    .map(
      (e) =>
        `<entry><id>${escapeXml(e.id)}</id><title>${escapeXml(e.title)}</title><link rel="alternate" type="text/html" href="${escapeXml(e.link)}"/><updated>${stamp(e.updated)}</updated><summary>${escapeXml(e.summary)}</summary></entry>`,
    )
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom"><id>${escapeXml(id)}</id><title>${escapeXml(title)}</title><subtitle>${escapeXml(subtitle)}</subtitle><link rel="alternate" type="text/html" href="${escapeXml(link)}"/><link rel="self" type="application/atom+xml" href="${escapeXml(self)}"/><updated>${updated}</updated><author><name>${escapeXml(author)}</name></author>${items}</feed>\n`;
};

/** Greedy word wrap into lines of at most `maxChars`, capped at `maxLines` (last line truncated). */
export const wrapText = (text, maxChars, maxLines = Infinity) => {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = truncate(`${kept[maxLines - 1]} ${lines[maxLines]}`, maxChars);
  return kept;
};
