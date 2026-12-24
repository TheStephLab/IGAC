import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyResult,
  checkEdit,
  editableFields,
  extractRelevant,
  isVerbatim,
  normaliseText,
  numberTokens,
  parseModelReply,
  renderReport,
} from '../src/lib/offer-check.js';
import { referrals } from '../src/referrals.js';

const TODAY = '2027-01-10';
const gousto = () => ({
  ...structuredClone(referrals.find((r) => r.slug === 'gousto')),
  youGet: { headline: '65% off your first box', detail: 'Then 40% off your second box.' },
  iGet: { headline: '£20 credit', detail: 'Credit once your friend’s first box is delivered.' },
  tagline: 'Get 65% off your first Gousto box',
  lastChecked: '2027-01-08',
  lastChanged: '2027-01-01',
  history: [{ date: '2027-01-01', youGet: '65% off your first box', iGet: '£20 credit' }],
});
const SOURCE = 'Refer a friend\nYour friend gets 75% off their first box and you get £30 credit.\nT&Cs apply.';
const result = (overrides = {}) => ({
  youGet: { status: 'changed', current: '75% off first box' },
  iGet: { status: 'changed', current: '£30 credit' },
  evidence: ['Your friend gets 75% off their first box and you get £30 credit.'],
  summary: 'Rewards increased.',
  edits: [
    { path: 'youGet.headline', value: '75% off your first box' },
    { path: 'iGet.headline', value: '£30 credit' },
    { path: 'tagline', value: 'Get 75% off your first Gousto box' },
  ],
  ...overrides,
});

describe('offer-check helpers', () => {
  it('normalises typography so verbatim quotes survive curly quotes and dashes', () => {
    assert.equal(normaliseText('Friend’s  “box” – now'), 'friend\'s "box" - now');
    assert.ok(isVerbatim('your friend gets 75% off … you get £30 credit', normaliseText(SOURCE)));
    assert.ok(!isVerbatim('Your friend gets 80% off their first box', normaliseText(SOURCE)));
  });

  it('extracts numbers without separators or trailing decimals', () => {
    assert.deepEqual([...numberTokens('£1,000.00 and 65% off 2 boxes')], ['1000', '65', '2']);
  });

  it('keeps only reward-related lines (with context) from a page', () => {
    const text = 'Home\nAbout us\nCareers\nRecipes\nRefer a friend\nGet £30 credit\nCookies\nPress\nJobs';
    const kept = extractRelevant(text).split('\n');
    assert.ok(kept.includes('Get £30 credit'));
    assert.ok(!kept.includes('Careers') && !kept.includes('Jobs'));
  });

  it('only exposes whitelisted text fields to the model', () => {
    const fields = editableFields(gousto());
    assert.ok('youGet.headline' in fields && 'faqs.0.a' in fields);
    assert.ok(!('url' in fields) && !('slug' in fields) && !('brandColor' in fields) && !('lastChecked' in fields));
  });

  it('parses fenced JSON replies and rejects malformed ones', () => {
    assert.equal(parseModelReply('```json\n' + JSON.stringify(result()) + '\n```').iGet.status, 'changed');
    assert.throws(() => parseModelReply('{"youGet":{"status":"maybe"}}'));
  });

  it('rejects unsafe edits', () => {
    const r = gousto();
    const nums = numberTokens(SOURCE);
    assert.equal(checkEdit(r, { path: 'url', value: 'https://evil.example' }, nums), 'field is not editable');
    assert.equal(checkEdit(r, { path: 'faqs.99.a', value: 'x' }, nums), 'field does not exist');
    assert.equal(checkEdit(r, { path: 'tagline', value: '<b>65%</b>' }, nums), 'contains markup');
    assert.equal(checkEdit(r, { path: 'tagline', value: 'See gousto.co.uk' }, nums), 'contains a link');
    assert.match(checkEdit(r, { path: 'iGet.headline', value: '£50 credit' }, nums), /figures not found.*50/);
    assert.equal(checkEdit(r, { path: 'iGet.headline', value: '£30 credit' }, nums), null);
  });
});

describe('applyResult', () => {
  it('applies verified changes and dates the check', () => {
    const { referral, outcome } = applyResult({ referral: gousto(), result: result(), sourceText: SOURCE, today: TODAY });
    assert.equal(outcome.status, 'updated');
    assert.equal(referral.youGet.headline, '75% off your first box');
    assert.equal(referral.iGet.headline, '£30 credit');
    assert.equal(referral.lastChecked, TODAY);
    assert.equal(outcome.applied.length, 3);
  });

  it('records the change date and a newest-first reward history', () => {
    const { referral } = applyResult({ referral: gousto(), result: result(), sourceText: SOURCE, today: TODAY });
    assert.equal(referral.lastChanged, TODAY);
    assert.deepEqual(referral.history, [
      { date: TODAY, youGet: '75% off your first box', iGet: '£30 credit' },
      { date: '2027-01-01', youGet: '65% off your first box', iGet: '£20 credit' },
    ]);

    const again = applyResult({
      referral,
      result: result({ edits: [{ path: 'iGet.headline', value: '£30 Gousto credit' }] }),
      sourceText: SOURCE,
      today: TODAY,
    });
    assert.equal(again.referral.history.length, 2, 'a second change on the same day replaces that day');
    assert.equal(again.referral.history[0].iGet, '£30 Gousto credit');
  });

  it('seeds history for offers without one and skips snapshots for detail-only edits', () => {
    const { history, lastChanged, ...bare } = gousto();
    const seeded = applyResult({ referral: bare, result: result(), sourceText: SOURCE, today: TODAY }).referral;
    assert.deepEqual(
      seeded.history.map((h) => h.date),
      [TODAY, bare.lastChecked],
    );

    const detailOnly = result({ edits: [{ path: 'youGet.detail', value: 'Then 75% off your second box.' }] });
    const updated = applyResult({ referral: gousto(), result: detailOnly, sourceText: SOURCE, today: TODAY }).referral;
    assert.equal(updated.lastChanged, TODAY);
    assert.equal(updated.history.length, 1);
  });

  it('is all-or-nothing when any edit fails a check', () => {
    const edits = [...result().edits, { path: 'iGet.detail', value: 'Plus a £500 bonus.' }];
    const original = gousto();
    const { referral, outcome } = applyResult({ referral: original, result: result({ edits }), sourceText: SOURCE, today: TODAY });
    assert.equal(outcome.status, 'needs-review');
    assert.equal(referral, original);
    assert.equal(outcome.rejected[0].path, 'iGet.detail');
  });

  it('ignores results whose evidence is not in the source', () => {
    const { referral, outcome } = applyResult({
      referral: gousto(),
      result: result({ evidence: ['Your friend gets 90% off everything.'] }),
      sourceText: SOURCE,
      today: TODAY,
    });
    assert.equal(outcome.status, 'unverified');
    assert.equal(referral.youGet.headline, '65% off your first box');
  });

  it('flags old amounts left behind in other fields', () => {
    const edits = result().edits.filter((e) => e.path !== 'tagline');
    const { outcome } = applyResult({ referral: gousto(), result: result({ edits }), sourceText: SOURCE, today: TODAY });
    assert.equal(outcome.status, 'updated');
    assert.match(outcome.notes[0], /65%.*tagline/);
  });

  it('only refreshes lastChecked on confirmed offers once a week', () => {
    const confirmed = result({
      youGet: { status: 'confirmed', current: '65% off' },
      iGet: { status: 'not_found', current: '' },
      evidence: ['Refer a friend'],
      edits: [{ path: 'tagline', value: 'ignored' }],
    });
    const recent = applyResult({ referral: gousto(), result: confirmed, sourceText: SOURCE, today: TODAY });
    assert.equal(recent.outcome.status, 'unchanged');
    assert.equal(recent.referral.lastChecked, '2027-01-08');
    assert.equal(recent.referral.tagline, 'Get 65% off your first Gousto box');

    const old = applyResult({ referral: { ...gousto(), lastChecked: '2026-12-01' }, result: confirmed, sourceText: SOURCE, today: TODAY });
    assert.equal(old.referral.lastChecked, TODAY);
  });

  it('changes nothing when the sources do not mention the rewards', () => {
    const silent = result({ youGet: { status: 'not_found', current: '' }, iGet: { status: 'not_found', current: '' } });
    const original = gousto();
    const { referral, outcome } = applyResult({ referral: original, result: silent, sourceText: SOURCE, today: TODAY });
    assert.equal(outcome.status, 'unknown');
    assert.equal(referral, original);
  });

  it('renders a report with changes and items needing attention', () => {
    const a = applyResult({ referral: gousto(), result: result(), sourceText: SOURCE, today: TODAY });
    const stale = { ...gousto(), slug: 'old', name: 'Old Offer', lastChecked: '2026-09-01' };
    const report = renderReport({
      outcomes: [a.outcome, { slug: 'old', name: 'Old Offer', status: 'unknown', applied: [], rejected: [], notes: [] }],
      referrals: [a.referral, stale],
      today: TODAY,
      model: 'test-model',
    });
    assert.match(report, /### Changes[\s\S]*~~65% off your first box~~ → 75% off your first box/);
    assert.match(report, /### Needs attention[\s\S]*Old Offer.*131 days/);
  });
});
