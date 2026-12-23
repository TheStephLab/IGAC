#!/usr/bin/env node
/**
 * Daily offer checker: reads each provider's own pages, asks a language model whether the
 * "you get" / "I get" rewards still match, and applies the vetted edits to src/data/referrals.json.
 *
 *   node scripts/check-offers.js [--dry-run] [--only <slug>] [--report <file>] [--results <file>]
 *
 * Environment:
 *   GITHUB_TOKEN / OFFER_CHECK_API_KEY  bearer token for the model API (GitHub Models by default)
 *   OFFER_CHECK_MODEL                   model id (default openai/gpt-4.1-mini)
 *   OFFER_CHECK_API_URL                 any OpenAI-compatible chat completions endpoint
 */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  RESULT_SCHEMA,
  applyResult,
  buildMessages,
  extractRelevant,
  needsAttention,
  parseModelReply,
  renderReport,
} from '../src/lib/offer-check.js';

const DATA_FILE = fileURLToPath(new URL('../src/data/referrals.json', import.meta.url));
const API_URL = process.env.OFFER_CHECK_API_URL || 'https://models.github.ai/inference/chat/completions';
const API_KEY = process.env.OFFER_CHECK_API_KEY || process.env.GITHUB_TOKEN || '';
const MODEL = process.env.OFFER_CHECK_MODEL || 'openai/gpt-4.1-mini';
const SOURCE_BUDGET = 12_000;
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const { values: args } = parseArgs({
  options: {
    'dry-run': { type: 'boolean', default: false },
    only: { type: 'string', multiple: true },
    report: { type: 'string' },
    results: { type: 'string' },
  },
});

/** Prefers a real browser (most offer pages are rendered client-side); falls back to plain HTTP. */
const createFetcher = async () => {
  try {
    const { chromium } = await import('playwright');
    // Full Chromium in new-headless mode is blocked by fewer bank/retail CDNs than the slim headless shell.
    const browser = await chromium.launch({ channel: 'chromium' }).catch(() => chromium.launch());
    const major = browser.version().split('.')[0];
    const userAgent = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`;
    const context = await browser.newContext({ locale: 'en-GB', userAgent, timezoneId: 'Europe/London' });
    return {
      async text(url) {
        const page = await context.newPage();
        try {
          const response = await page.goto(url, { waitUntil: 'load', timeout: 45_000 });
          if (response && response.status() >= 400) throw new Error(`HTTP ${response.status()}`);
          await page.waitForTimeout(2_500);
          const text = await page.evaluate(() => document.body?.innerText ?? '');
          if (/verifying you are human|checking your browser|access denied/i.test(text.slice(0, 400))) throw new Error('blocked by a bot check');
          return text;
        } finally {
          await page.close();
        }
      },
      close: () => browser.close(),
    };
  } catch (error) {
    console.warn(`Playwright unavailable (${error.message.split('\n')[0]}); using plain HTTP.`);
    return {
      async text(url) {
        const response = await fetch(url, { headers: { 'user-agent': USER_AGENT, 'accept-language': 'en-GB' }, redirect: 'follow' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return (await response.text())
          .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ')
          .replace(/<\/(p|div|li|h\d|tr|section|br)>|<br\s*\/?>/gi, '\n')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;/g, ' ')
          .replace(/&pound;/g, '£')
          .replace(/&amp;/g, '&');
      },
      close: async () => {},
    };
  }
};

const gatherSources = async (fetcher, referral) => {
  const urls = [...new Set(referral.sources?.length ? referral.sources : [referral.url])];
  const perSource = Math.floor(SOURCE_BUDGET / urls.length);
  const sections = [];
  const failures = [];
  for (const url of urls) {
    try {
      const relevant = extractRelevant(await fetcher.text(url), perSource);
      if (relevant) sections.push(`--- ${url}\n${relevant}`);
      else failures.push(`${url}: nothing relevant on the page`);
    } catch (error) {
      failures.push(`${url}: ${error.message.split('\n')[0]}`);
    }
  }
  return { text: sections.join('\n\n'), failures };
};

const callModel = async (messages) => {
  let format = { type: 'json_schema', json_schema: { name: 'offer_check', strict: true, schema: RESULT_SCHEMA } };
  for (let attempt = 1; attempt <= 4; attempt++) {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${API_KEY}`,
        'content-type': 'application/json',
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
      },
      body: JSON.stringify({ model: MODEL, messages, temperature: 0, response_format: format }),
    });
    if (response.ok) {
      const text = await response.text();
      let body;
      try {
        body = JSON.parse(text);
      } catch {
        throw new Error(`model API returned non-JSON (${response.status}, ${response.headers.get('content-type')}): ${text.slice(0, 200)}`);
      }
      const content = body.choices?.[0]?.message?.content;
      try {
        return parseModelReply(content);
      } catch (error) {
        throw new Error(`${error.message} — reply began: ${JSON.stringify(String(content).slice(0, 160))}`);
      }
    }
    const detail = (await response.text()).slice(0, 300);
    if (response.status === 400 && format.type === 'json_schema' && /response_format|json_schema|schema/i.test(detail)) {
      format = { type: 'json_object' };
      continue;
    }
    if (response.status === 429 || response.status >= 500) {
      const wait = Math.min(Number(response.headers.get('retry-after')) || 20 * attempt, 90);
      console.warn(`  model API ${response.status}; retrying in ${wait}s`);
      await sleep(wait * 1000);
      continue;
    }
    throw new Error(`model API ${response.status}: ${detail}`);
  }
  throw new Error('model API kept failing (rate limited?)');
};

const main = async () => {
  const raw = readFileSync(DATA_FILE, 'utf8').replace(/\r\n/g, '\n');
  const referrals = JSON.parse(raw);
  const today = new Date().toISOString().slice(0, 10);
  const selected = new Set(args.only ?? referrals.map((r) => r.slug));
  const unknownSlugs = [...selected].filter((s) => !referrals.some((r) => r.slug === s));
  if (unknownSlugs.length) throw new Error(`Unknown slug(s): ${unknownSlugs.join(', ')}`);
  if (!API_KEY) console.warn('No GITHUB_TOKEN or OFFER_CHECK_API_KEY set — fetching sources only.');

  const fetcher = await createFetcher();
  const outcomes = [];
  const updated = [];
  try {
    for (const referral of referrals) {
      if (!selected.has(referral.slug)) {
        updated.push(referral);
        continue;
      }
      console.log(`Checking ${referral.name}…`);
      const sources = await gatherSources(fetcher, referral);
      let next = referral;
      let outcome;
      if (!sources.text) {
        outcome = { slug: referral.slug, name: referral.name, status: 'unknown', applied: [], rejected: [], notes: ['No source page could be read.'] };
      } else if (!API_KEY) {
        outcome = { slug: referral.slug, name: referral.name, status: 'unknown', applied: [], rejected: [], notes: [`Read ${sources.text.length} characters; no model token.`] };
      } else {
        try {
          const result = await callModel(buildMessages(referral, sources.text));
          ({ referral: next, outcome } = applyResult({ referral, result, sourceText: sources.text, today }));
        } catch (error) {
          outcome = { slug: referral.slug, name: referral.name, status: 'error', applied: [], rejected: [], notes: [error.message] };
        }
        await sleep(4_500);
      }
      if (sources.failures.length) outcome.notes.push(`Unreadable: ${sources.failures.join('; ')}`);
      console.log(`  → ${outcome.status}${outcome.applied.length ? ` (${outcome.applied.length} edits)` : ''}`);
      outcomes.push(outcome);
      updated.push(next);
    }
  } finally {
    await fetcher.close();
  }

  const json = `${JSON.stringify(updated, null, 2)}\n`;
  const changed = json !== raw;
  const contentChanged = outcomes.some((o) => o.applied.length);
  if (changed && !args['dry-run']) writeFileSync(DATA_FILE, json);

  const report = renderReport({ outcomes, referrals: updated, today, model: API_KEY ? MODEL : '' });
  const bySlug = new Map(updated.map((r) => [r.slug, r]));
  const attention = outcomes.some((o) => needsAttention(o, bySlug.get(o.slug), today));
  console.log(`\n${report}`);
  if (args.report) writeFileSync(args.report, report);
  if (args.results) writeFileSync(args.results, `${JSON.stringify({ today, model: MODEL, outcomes }, null, 2)}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `changed=${changed && !args['dry-run']}\ncontent_changed=${contentChanged}\nattention=${attention}\n`,
    );
  }

  if (API_KEY && outcomes.some((o) => o.status === 'error') && !outcomes.some((o) => o.youGet)) {
    throw new Error('Every model call failed — check the token, model name and the workflow\'s `models: read` permission.');
  }
};

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
