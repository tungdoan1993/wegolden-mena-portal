import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from '../build.js';
import { containsConfidential } from '../src/blog/confidential.js';
import { config } from '../src/config.js';
import { eventRequest } from '../src/assets-worker.js';
import {
  REFRESH_MS,
  STALE_MS,
  countdownTarget,
  isStale,
  milestoneLabel,
  phase,
  poolRemainingRatio,
  publicAlias,
} from '../public/assets/js/ib-weekly-event-logic.js';

const ROOT = join(import.meta.dirname, '..');
const SAMPLE_PATH = join(ROOT, 'public/data/ib-weekly-event/current.json');

function keys(value, prefix = '') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return prefix ? [prefix] : [];
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
}

test('sample file is fictional, public-safe, and shaped for the board', () => {
  const raw = readFileSync(SAMPLE_PATH, 'utf8');
  const data = JSON.parse(raw);
  assert.equal(containsConfidential(raw), false);
  assert.equal(data.is_sample, true);
  assert.equal(data.provisional, true);
  assert.equal(data.week_number, 1);
  assert.equal(data.week_count, 4);
  assert.equal(data.status, 'upcoming');
  assert.equal(data.pool_total, 1000);
  assert.equal(data.currency, 'USD');
  assert.equal(Date.parse(data.week_start), Date.parse('2026-12-21T00:00:00+04:00'));
  assert.equal(Date.parse(data.week_end), Date.parse('2026-12-28T00:00:00+04:00'));
  assert.equal(data.milestones.length, 4);
  assert.equal(data.leaderboard.length, 10);
  const rowKeys = new Set(['rank', 'alias', 'country', 'score', 'milestone_id']);
  for (const row of data.leaderboard) {
    for (const key of Object.keys(row)) assert.ok(rowKeys.has(key), key);
    assert.match(row.alias, /^IB /);
    assert.equal(publicAlias(row.alias), row.alias);
    assert.equal(/@|https?:|www\./i.test(JSON.stringify(row)), false);
  }
  for (const tier of data.milestones) {
    assert.match(tier.label.en, /Sample/i);
    assert.match(tier.label.ar, /تجريب/);
    assert.match(tier.label.fa, /نمونه/);
  }
  assert.match(data.score.label.en, /Sample/i);
  assert.equal(phase(data, new Date('2026-12-14T18:00:00+04:00')), 'upcoming');
  assert.equal(phase(data, new Date('2026-12-22T12:00:00+04:00')), 'live');
  assert.equal(phase({ ...data, status: 'live' }, new Date('2026-12-28T00:00:00+04:00')), 'closed');
  assert.equal(phase({ ...data, status: 'closed' }, new Date('2026-12-22T12:00:00+04:00')), 'closed');
  assert.equal(countdownTarget(data, 'upcoming'), Date.parse(data.week_start));
  assert.equal(countdownTarget(data, 'live'), Date.parse(data.week_end));
  assert.equal(countdownTarget(data, 'closed'), null);
  assert.equal(poolRemainingRatio(data.pool_remaining, data.pool_total), 0.72);
  assert.equal(milestoneLabel(data.milestones, 'sample-starter', 'ar'), data.milestones[0].label.ar);
  assert.equal(isStale(data.updated_at, new Date('2026-12-15T18:00:00+04:00')), false);
  assert.equal(isStale(data.updated_at, new Date('2026-12-15T18:00:01+04:00')), true);
  assert.equal(isStale('not-a-date', new Date()), true);
  assert.equal(publicAlias('partner@example.com'), '');
  assert.equal(publicAlias('IB #1234567'), '');
  assert.equal(REFRESH_MS, 5 * 60 * 1000);
  assert.equal(STALE_MS, 24 * 60 * 60 * 1000);
});

test('the event page is built for en/ar/fa and left out of nav, sitemap, and hreflang', async () => {
  assert.equal(config.pages.includes('ib-weekly-cash-event'), false);
  const enKeys = keys(JSON.parse(readFileSync(join(ROOT, 'src/i18n/en.json'), 'utf8')).pages['ib-weekly-cash-event']);
  for (const lang of ['ar', 'fa']) {
    const other = keys(JSON.parse(readFileSync(join(ROOT, `src/i18n/${lang}.json`), 'utf8')).pages['ib-weekly-cash-event']);
    assert.deepEqual(other, enKeys);
    const description = JSON.parse(readFileSync(join(ROOT, `src/i18n/${lang}.json`), 'utf8')).pages['ib-weekly-cash-event'].description;
    assert.ok([...description].length <= 160);
  }

  const out = mkdtempSync(join(tmpdir(), 'wg-ib-event-'));
  try {
    await build({ out, root: ROOT, now: new Date('2026-12-14T18:00:00+04:00') });
    const sitemap = readFileSync(join(out, 'sitemap.xml'), 'utf8');
    const home = readFileSync(join(out, 'en/index.html'), 'utf8');
    assert.doesNotMatch(sitemap, /ib-weekly-cash-event/);
    assert.doesNotMatch(home, /ib-weekly-cash-event/);
    assert.match(readFileSync(join(out, 'data/ib-weekly-event/current.json'), 'utf8'), /"is_sample": true/);

    for (const lang of ['en', 'ar', 'fa']) {
      const html = readFileSync(join(out, lang, 'ib-weekly-cash-event/index.html'), 'utf8');
      const dir = lang === 'en' ? 'ltr' : 'rtl';
      const copy = JSON.parse(readFileSync(join(ROOT, `src/i18n/${lang}.json`), 'utf8'));
      assert.match(html, new RegExp(`<html lang="${lang}" dir="${dir}">`));
      assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
      assert.match(html, new RegExp(`<link rel="canonical" href="https://wegoldenpartners.com/${lang}/ib-weekly-cash-event/">`));
      assert.doesNotMatch(html, /<link rel="alternate" hreflang=/);
      assert.doesNotMatch(html, /application\/ld\+json/);
      assert.doesNotMatch(html, /data-promo-popup/);
      assert.doesNotMatch(html, /free money/i);
      assert.match(html, /href="\.\.\/index\.html"/);
      assert.match(html, /href="\.\.\/\.\.\/assets\/css\/site\.css"/);
      assert.match(html, /type="module"/);
      assert.match(html, /\/data\/ib-weekly-event\/current\.json/);
      assert.match(html, /cache: 'no-store'|ib-weekly-event\.js/);
      const nav = html.match(/<nav class="main-nav"[\s\S]*?<\/ul>/)[0];
      const footer = html.match(/<ul class="footer-list">[\s\S]*?<\/ul>/)[0];
      assert.doesNotMatch(nav, /ib-weekly-cash-event/);
      assert.doesNotMatch(footer, /ib-weekly-cash-event/);
      assert.match(html, new RegExp(copy.pages['ib-weekly-cash-event'].sample.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.match(html, new RegExp(copy.footer.risk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.match(html, /data-sample[^>]*hidden/);
    }
    const script = readFileSync(join(out, 'assets/js/ib-weekly-event.js'), 'utf8');
    assert.match(script, /cache:\s*'no-store'/);
    assert.match(script, /REFRESH_MS/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('the preview worker rewrites only the event directory', () => {
  assert.deepEqual(eventRequest('/en/ib-weekly-cash-event'), { redirect: '/en/ib-weekly-cash-event/' });
  assert.deepEqual(eventRequest('/ar/ib-weekly-cash-event/'), { pathname: '/ar/ib-weekly-cash-event/index.html' });
  assert.deepEqual(eventRequest('/fa/ib-weekly-cash-event/'), { pathname: '/fa/ib-weekly-cash-event/index.html' });
  assert.equal(eventRequest('/en/index.html'), null);
  assert.equal(eventRequest('/en/ib-weekly-cash-event/index.html'), null);
});
