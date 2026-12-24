/**
 * Pure helpers for the daily offer checker (scripts/check-offers.js).
 *
 * A language model reads the providers' own pages and proposes edits, but nothing it says is trusted:
 * every edit must target a whitelisted text field and stay plain text of a sensible length.
 * Any new figure must appear in the fetched source text, and the evidence quotes must be verbatim.
 * Edits for one offer are applied all-or-nothing, so a page never ends up half-updated.
 */
import { findReferralProblems } from './validate.js';

/** Fields the checker may rewrite. Everything else (links, slugs, colours, codes) is off-limits. */
export const EDITABLE_PATH =
  /^(tagline|summary|about|titleHook|seoTitle|seoDescription|(youGet|iGet)\.(headline|detail)|steps\.\d+|terms\.\d+|faqs\.\d+\.(q|a)|keywords\.\d+)$/;

export const MAX_EDITS_PER_OFFER = 20;
export const HEADLINE_MAX = 70;
export const REFRESH_AFTER_DAYS = 7;
export const STALE_AFTER_DAYS = 60;

const RELEVANT =
  /refer|friend|invite|reward|bonus|credit|cashback|cash back|voucher|gift card|discount|£|%|\boff\b|earn|free|qualif|eligib|expire|terms/i;

export const getPath = (obj, path) => path.split('.').reduce((v, key) => (v == null ? undefined : v[key]), obj);

export const setPath = (obj, path, value) => {
  const keys = path.split('.');
  const last = keys.pop();
  const parent = keys.reduce((v, key) => v[key], obj);
  parent[last] = value;
};

/** Flattens the editable string fields of a referral into a `path → value` map for the prompt. */
export const editableFields = (referral) => {
  const fields = {};
  const walk = (value, path) => {
    if (typeof value === 'string') {
      if (EDITABLE_PATH.test(path)) fields[path] = value;
    } else if (Array.isArray(value)) {
      value.forEach((v, i) => walk(v, `${path}.${i}`));
    } else if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) walk(v, path ? `${path}.${k}` : k);
    }
  };
  walk(referral, '');
  return fields;
};

/** Lowercases and canonicalises punctuation and whitespace so verbatim-quote checks survive typographic differences. */
export const normaliseText = (text) =>
  String(text)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u2018\u2019\u201a\u201b\u2032`´]/g, "'")
    .replace(/[\u201c\u201d\u201e\u201f\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

/** Every number in the text, with thousands separators and trailing ".00" removed ("£1,000.00" → "1000"). */
export const numberTokens = (text) =>
  new Set(
    (String(text).match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => {
      const plain = n.replace(/,/g, '');
      return plain.includes('.') ? String(Number(plain)) : plain.replace(/^0+(?=\d)/, '');
    }),
  );

/** Money and percentage amounts ("£40", "65%"), used to spot stale figures left behind after a change. */
export const rewardAmounts = (text) =>
  new Set(
    (String(text).match(/£\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s?%/g) ?? []).map((m) =>
      m.replace(/[\s,]/g, '').replace(/\.0+(?=%|$)/, ''),
    ),
  );

/**
 * Keeps the lines of a page that talk about rewards (plus one line of context either side),
 * so the prompt stays within small model context windows.
 */
export const extractRelevant = (text, maxChars = 6000) => {
  const lines = String(text)
    .split(/\n+/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const keep = new Set();
  lines.forEach((line, i) => {
    if (RELEVANT.test(line)) for (const j of [i - 1, i, i + 1]) if (j >= 0 && j < lines.length) keep.add(j);
  });
  const out = [];
  let size = 0;
  let previous = '';
  for (const i of [...keep].sort((a, b) => a - b)) {
    const line = lines[i].length > 600 ? `${lines[i].slice(0, 600)}…` : lines[i];
    if (line === previous) continue;
    if (size + line.length + 1 > maxChars) break;
    out.push(line);
    size += line.length + 1;
    previous = line;
  }
  return out.join('\n');
};

export const RESULT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['youGet', 'iGet', 'evidence', 'summary', 'edits'],
  properties: {
    youGet: {
      type: 'object',
      additionalProperties: false,
      required: ['status', 'current'],
      properties: {
        status: { type: 'string', enum: ['confirmed', 'changed', 'not_found'] },
        current: { type: 'string' },
      },
    },
    iGet: {
      type: 'object',
      additionalProperties: false,
      required: ['status', 'current'],
      properties: {
        status: { type: 'string', enum: ['confirmed', 'changed', 'not_found'] },
        current: { type: 'string' },
      },
    },
    evidence: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
    edits: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['path', 'value'],
        properties: { path: { type: 'string' }, value: { type: 'string' } },
      },
    },
  },
};

export const buildMessages = (referral, sourceText) => [
  {
    role: 'system',
    content: [
      'You audit UK referral offers for a small website. You compare what the website currently says against the official source text and report whether the rewards still match.',
      'Rules:',
      '- Use ONLY the SOURCE TEXT. Never use prior knowledge, and never guess.',
      '- "youGet" is what the new customer receives; "iGet" is what the person who shared the link receives.',
      '- For each side, status is "confirmed" when the source states the same reward, "changed" when the source clearly states a different reward, and "not_found" when the source does not state it. Missing information is never a change.',
      '- "current" is a short description of that side\'s reward according to the source (empty when not_found).',
      '- "evidence" holds 1-3 short quotes (under 200 characters each), copied character-for-character from the SOURCE TEXT, that state the rewards.',
      '- Only when a side is "changed", "edits" rewrites every listed website field whose facts are now wrong, including amounts mentioned in the tagline, title hook, summary, steps, terms, FAQs and keywords. Keep the existing tone, structure and British English, keep headlines under 70 characters and any titleHook under 35 characters, and change nothing that is still correct. Otherwise "edits" is empty.',
      '- Each edit has a "path" copied exactly from WEBSITE FIELDS and the complete new plain-text "value" (no HTML, no links). Every figure you write must appear in the SOURCE TEXT.',
      '- Headlines state the exact offer with its figure, e.g. "50% off your first box" or "£20 credit". Never write "up to", "around", "approximately", "the same" or catch-alls like "a discount on your first box"; if the source only gives a range or tiers, list them ("£5, £10 or £20").',
      'Reply with JSON only.',
    ].join('\n'),
  },
  {
    role: 'user',
    content: [
      `SERVICE: ${referral.name} (${referral.website})`,
      '',
      'WEBSITE FIELDS (path → current text):',
      JSON.stringify(editableFields(referral), null, 1),
      '',
      'SOURCE TEXT (from the official pages):',
      sourceText,
    ].join('\n'),
  },
];

/** Parses a model reply, tolerating code fences, and checks it has the expected shape. */
export const parseModelReply = (content) => {
  const text = String(content ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/, '');
  const result = JSON.parse(text);
  const sideOk = (s) => s && ['confirmed', 'changed', 'not_found'].includes(s.status);
  if (!sideOk(result?.youGet) || !sideOk(result?.iGet)) throw new Error('Model reply is missing youGet/iGet status');
  return {
    youGet: { status: result.youGet.status, current: String(result.youGet.current ?? '') },
    iGet: { status: result.iGet.status, current: String(result.iGet.current ?? '') },
    evidence: Array.isArray(result.evidence) ? result.evidence.map(String) : [],
    summary: String(result.summary ?? ''),
    edits: Array.isArray(result.edits) ? result.edits : [],
  };
};

/** A quote counts as evidence only if it (or each "…"-separated fragment) appears in the source text. */
export const isVerbatim = (quote, normalisedSource) => {
  const parts = normaliseText(quote)
    .replace(/^["']|["']$/g, '')
    .split(/\s*(?:…|\.\.\.)\s*/)
    .filter((p) => p.length >= 4);
  return parts.length > 0 && parts.every((p) => normalisedSource.includes(p));
};

/** Returns why an edit is unsafe, or null when it can be applied. */
export const checkEdit = (referral, edit, sourceNumbers) => {
  if (!edit || typeof edit.path !== 'string' || typeof edit.value !== 'string') return 'malformed edit';
  if (!EDITABLE_PATH.test(edit.path)) return 'field is not editable';
  const old = getPath(referral, edit.path);
  if (typeof old !== 'string') return 'field does not exist';
  const value = edit.value.trim();
  if (!value) return 'empty value';
  if (/[<>]/.test(value)) return 'contains markup';
  if (/https?:|www\.|\.(com|co\.uk|org|io)\b/i.test(value)) return 'contains a link';
  if (/\.headline$/.test(edit.path) && value.length > Math.max(HEADLINE_MAX, old.length)) return 'headline too long';
  if (value.length > Math.max(old.length * 2, old.length + 160)) return 'value grew too much';
  const oldNumbers = numberTokens(old);
  const invented = [...numberTokens(value)].filter((n) => !oldNumbers.has(n) && !sourceNumbers.has(n));
  if (invented.length) return `figures not found in the source: ${invented.join(', ')}`;
  return null;
};

export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export const HISTORY_MAX = 12;

const snapshot = (referral, date) => ({ date, youGet: referral.youGet.headline, iGet: referral.iGet.headline });

/**
 * Newest-first reward history after an update: a new snapshot is added only when a headline changes,
 * and a second change on the same day replaces that day's snapshot. Offers without history are seeded
 * with their previous headlines first, dated when they last changed.
 */
export const recordHistory = (before, after, today) => {
  const history = before.history?.length ? before.history : [snapshot(before, before.lastChanged ?? before.lastChecked)];
  const latest = history[0];
  if (latest.youGet === after.youGet.headline && latest.iGet === after.iGet.headline) return history;
  const rest = latest.date === today ? history.slice(1) : history;
  return [snapshot(after, today), ...rest].slice(0, HISTORY_MAX);
};

/**
 * Applies one model result to one referral.
 *
 * @returns {{ referral: object, outcome: { slug: string, name: string, status: string, youGet?: object, iGet?: object,
 *   summary?: string, evidence?: string[], applied: Array<{path: string, from: string, to: string}>,
 *   rejected: Array<{path: string, value: string, reason: string}>, notes: string[] } }}
 *
 * Status is one of: unchanged, updated, needs-review, unverified, unknown, error.
 */
export const applyResult = ({ referral, result, sourceText, today }) => {
  const outcome = { slug: referral.slug, name: referral.name, status: 'unknown', applied: [], rejected: [], notes: [] };
  if (!result) return { referral, outcome };
  Object.assign(outcome, { youGet: result.youGet, iGet: result.iGet, summary: result.summary, evidence: result.evidence });

  const sides = [result.youGet.status, result.iGet.status];
  if (sides.every((s) => s === 'not_found')) {
    outcome.notes.push('The sources do not state the rewards.');
    return { referral, outcome };
  }

  const normalisedSource = normaliseText(sourceText);
  const verified = result.evidence.filter((q) => isVerbatim(q, normalisedSource));
  if (!verified.length) {
    outcome.status = 'unverified';
    outcome.notes.push('No evidence quote matched the source text, so the result was ignored.');
    return { referral, outcome };
  }

  if (!sides.includes('changed')) {
    outcome.status = 'unchanged';
    if (daysBetween(referral.lastChecked, today) >= REFRESH_AFTER_DAYS) {
      return { referral: { ...referral, lastChecked: today }, outcome };
    }
    return { referral, outcome };
  }

  const edits = result.edits.filter((e) => e && getPath(referral, e.path) !== e.value?.trim?.());
  if (!edits.length) {
    outcome.status = 'needs-review';
    outcome.notes.push('The offer seems to have changed, but no edits were proposed.');
    return { referral, outcome };
  }
  if (edits.length > MAX_EDITS_PER_OFFER) {
    outcome.status = 'needs-review';
    outcome.notes.push(`Too many edits proposed (${edits.length}).`);
    return { referral, outcome };
  }

  const sourceNumbers = numberTokens(sourceText);
  const seen = new Set();
  for (const edit of edits) {
    const reason = seen.has(edit.path) ? 'duplicate edit' : checkEdit(referral, edit, sourceNumbers);
    seen.add(edit.path);
    if (reason) outcome.rejected.push({ path: String(edit.path), value: String(edit.value), reason });
  }
  if (outcome.rejected.length) {
    outcome.status = 'needs-review';
    outcome.notes.push('At least one proposed edit failed the safety checks, so none were applied.');
    return { referral, outcome };
  }

  const updated = structuredClone(referral);
  for (const edit of edits) {
    outcome.applied.push({ path: edit.path, from: getPath(referral, edit.path), to: edit.value.trim() });
    setPath(updated, edit.path, edit.value.trim());
  }
  updated.lastChecked = today;
  updated.lastChanged = today;
  updated.history = recordHistory(referral, updated, today);

  const problems = findReferralProblems([updated]);
  if (problems.length) {
    outcome.status = 'needs-review';
    outcome.rejected = outcome.applied.map((a) => ({ path: a.path, value: a.to, reason: 'failed validation' }));
    outcome.applied = [];
    outcome.notes.push(`The edited offer failed validation: ${problems.join('; ')}`);
    return { referral, outcome };
  }

  const removed = [...rewardAmounts(`${referral.youGet.headline} ${referral.iGet.headline}`)].filter(
    (a) => !rewardAmounts(`${updated.youGet.headline} ${updated.iGet.headline}`).has(a),
  );
  const leftovers = Object.entries(editableFields(updated)).filter(([, text]) => removed.some((a) => rewardAmounts(text).has(a)));
  if (leftovers.length) {
    outcome.notes.push(`Old amounts (${removed.join(', ')}) still appear in: ${leftovers.map(([p]) => p).join(', ')}.`);
  }

  outcome.status = 'updated';
  return { referral: updated, outcome };
};

/** Outcomes that a human should look at (shown in the run summary and tracked in an issue). */
export const needsAttention = (outcome, referral, today) =>
  ['needs-review', 'unverified', 'error'].includes(outcome.status) ||
  (outcome.status === 'updated' && outcome.notes.length > 0) ||
  daysBetween(referral.lastChecked, today) > STALE_AFTER_DAYS;

const cell = (text) => String(text ?? '').replace(/\|/g, '&#124;').replace(/\s+/g, ' ').trim() || '—';
const ICON = { updated: '🔄', unchanged: '✅', 'needs-review': '⚠️', unverified: '⚠️', unknown: '❔', error: '❌' };

/** Markdown report used for the job summary, the pull request body and the attention issue. */
export const renderReport = ({ outcomes, referrals, today, model }) => {
  const bySlug = new Map(referrals.map((r) => [r.slug, r]));
  const lines = [
    `## Offer check — ${today}`,
    '',
    `Checked ${outcomes.length} offer${outcomes.length === 1 ? '' : 's'} against the providers' own pages${model ? ` using \`${model}\`` : ''}.`,
    '',
    '| Offer | Result | You get (source) | I get (source) | Last checked | Notes |',
    '|---|---|---|---|---|---|',
  ];
  for (const o of outcomes) {
    lines.push(
      `| ${cell(o.name)} | ${ICON[o.status] ?? ''} ${o.status} | ${cell(o.youGet?.current)} | ${cell(o.iGet?.current)} | ${bySlug.get(o.slug)?.lastChecked ?? '—'} | ${cell(o.notes.join(' '))} |`,
    );
  }
  const changed = outcomes.filter((o) => o.applied.length);
  if (changed.length) {
    lines.push('', '### Changes');
    for (const o of changed) {
      lines.push('', `**${o.name}** — ${o.summary || 'offer updated'}`);
      for (const a of o.applied) lines.push(`- \`${a.path}\`: ~~${cell(a.from)}~~ → ${cell(a.to)}`);
      for (const q of o.evidence ?? []) lines.push(`  > ${cell(q)}`);
    }
  }
  const attention = outcomes.filter((o) => needsAttention(o, bySlug.get(o.slug) ?? { lastChecked: today }, today));
  if (attention.length) {
    lines.push('', '### Needs attention');
    for (const o of attention) {
      const age = daysBetween(bySlug.get(o.slug)?.lastChecked ?? today, today);
      const reasons = [...o.notes];
      if (age > STALE_AFTER_DAYS) reasons.push(`Not confirmed for ${age} days — check it by hand.`);
      lines.push(`- **${o.name}** (${o.status}): ${reasons.join(' ') || 'see details above.'}`);
      for (const r of o.rejected) lines.push(`  - rejected \`${r.path}\` (${r.reason}): ${cell(r.value)}`);
    }
  }
  return `${lines.join('\n')}\n`;
};
