/**
 * Tiny ranked search over the offer catalogue.
 *
 * These are plain function declarations with no imports or outer references: build.js inlines
 * their source into the client script (Function#toString), so the browser and the tests run the
 * exact same code and the haystacks can be normalised once at build time.
 */

/** Lowercases, strips accents and punctuation, and splits currency symbols from numbers ("£50" → "£ 50"). */
export function normaliseSearch(text) {
  return String(text ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/([£€$%])/g, ' $1 ')
    .replace(/[^a-z0-9£€$%]+/g, ' ')
    .trim()
    .replace(/ +/g, ' ');
}

/** True when `a` and `b` differ by at most one insertion, deletion, substitution or adjacent swap. */
export function isNearMatch(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (i === a.length && a.length === b.length) return true;
  const restEqual = (x, y) => a.slice(x) === b.slice(y);
  return (
    restEqual(i + 1, i + 1) ||
    restEqual(i + 1, i) ||
    restEqual(i, i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && restEqual(i + 2, i + 2))
  );
}

/**
 * Scores how well `query` matches an offer: 0 means "hide", higher ranks first.
 * Every meaningful query word must match; filler words ("referral code for my…") are ignored if they don't.
 */
export function scoreSearch(query, name, text) {
  const filler = new Set(
    'a an and the for of to in on my me i is it with get best uk code codes referral referrals refer link links offer offers invite promo deal deals'.split(' '),
  );
  const tokens = normaliseSearch(query).split(' ').filter(Boolean);
  if (tokens.length === 0) return 1;
  const nameWords = normaliseSearch(name).split(' ');
  const words = normaliseSearch(text).split(' ');
  let score = 0;
  let matched = 0;
  for (const token of tokens) {
    let best = 0;
    if (nameWords.some((w) => w.startsWith(token))) best = 4;
    else if (words.some((w) => w.startsWith(token))) best = 2;
    else if (token.length >= 3 && words.some((w) => w.includes(token))) best = 1;
    else if (token.length >= 5 && words.some((w) => isNearMatch(token, w) || isNearMatch(token, w.slice(0, token.length)))) best = 0.5;
    if (best === 0) {
      if (filler.has(token)) continue;
      return 0;
    }
    score += best;
    matched++;
  }
  return matched === 0 ? 1 : score;
}
