import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from '../build.js';
import { containsConfidential } from '../src/blog/confidential.js';
import { config } from '../src/config.js';
import { eventRequest } from '../src/assets-worker.js';
import { findWeek, goldenHour, isStale, poolRemaining } from '../public/assets/js/ib-weekly-event-logic.js';

const ROOT = join(import.meta.dirname, '..');
const SAMPLE_PATH = join(ROOT, 'public/data/ib-weekly-event/current.json');

function keys(value, prefix = '') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return prefix ? [prefix] : [];
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
}

test('public fund file is sample aggregates only', () => {
  const raw = readFileSync(SAMPLE_PATH, 'utf8');
  const data = JSON.parse(raw);
  assert.equal(containsConfidential(raw), false);
  assert.equal(data.is_sample, true);
  assert.equal(data.pool_total, 1000);
  assert.ok(data.generated_at.endsWith('+04:00'));
  assert.equal(data.weeks.length, 4);
  assert.equal(data.weeks[0].buckets.find((b) => b.id === 'golden_hour').total, 120);
  assert.equal(data.weeks[0].buckets.find((b) => b.id === 'reserve').total, 130);
  assert.equal(data.weeks[1].buckets.find((b) => b.id === 'golden_hour').total, 140);
  assert.equal(poolRemaining(data.buckets), 1000);
  assert.equal(data.buckets.reduce((sum, item) => sum + item.total, 0), 1000);
  assert.deepEqual(data.ticker, []);
  assert.equal(findWeek(data.weeks, new Date('2026-12-14T22:00:00+04:00')).phase, 'upcoming');
  assert.equal(findWeek(data.weeks, new Date('2026-12-16T12:00:00+04:00')).week.number, 1);
  assert.equal(goldenHour(new Date('2026-12-16T20:30:00+04:00'), data.golden_hour).live, true);
  assert.equal(goldenHour(new Date('2026-12-16T19:00:00+04:00'), data.golden_hour).live, false);
  assert.equal(isStale(data.generated_at, new Date('2026-12-16T00:00:00+04:00')), true);
  assert.equal(/net_qualifying|deposit_usd|ib_key|email/i.test(raw), false);
});

test('event and terms pages stay unlisted and show the public rules', async () => {
  assert.equal(config.pages.includes('ib-weekly-cash-event'), false);
  assert.equal(config.showRewardAmountsPublic, true);
  const enKeys = keys(JSON.parse(readFileSync(join(ROOT, 'src/i18n/en.json'), 'utf8')).pages['ib-weekly-cash-event']);
  for (const lang of ['ar', 'fa']) {
    const other = keys(JSON.parse(readFileSync(join(ROOT, `src/i18n/${lang}.json`), 'utf8')).pages['ib-weekly-cash-event']);
    assert.deepEqual(other, enKeys);
  }
  const out = mkdtempSync(join(tmpdir(), 'wg-ib-event-'));
  try {
    await build({ out, root: ROOT, now: new Date('2026-12-14T22:00:00+04:00') });
    const sitemap = readFileSync(join(out, 'sitemap.xml'), 'utf8');
    assert.doesNotMatch(sitemap, /ib-weekly-cash-event/);
    assert.doesNotMatch(readFileSync(join(out, 'en/index.html'), 'utf8'), /ib-weekly-cash-event/);
    const clocks = {
      en: /Cairo/,
      ar: /القاهرة/,
      fa: /تهران/,
    };
    for (const lang of ['en', 'ar', 'fa']) {
      const html = readFileSync(join(out, lang, 'ib-weekly-cash-event/index.html'), 'utf8');
      const terms = readFileSync(join(out, lang, 'ib-weekly-cash-event/terms/index.html'), 'utf8');
      const dir = lang === 'en' ? 'ltr' : 'rtl';
      assert.match(html, new RegExp(`<html lang="${lang}" dir="${dir}">`));
      assert.match(html, /noindex, nofollow/);
      assert.match(terms, /noindex, nofollow/);
      assert.match(html, clocks[lang]);
      assert.match(terms, clocks[lang]);
      assert.match(html, /SAMPLE DATA|بيانات تجريبية|داده نمونه/);
      assert.match(html, /10:30/);
      assert.match(html, /1–2 business days \(Dubai working days\)|خلال يوم إلى يومَي عمل \(حسب أيام العمل في دبي\)|۱ تا ۲ روز کاری \(روزهای کاری دبی\)/);
      assert.match(html, /18:00–19:00/);
      assert.match(html, /19:30–20:30/);
      assert.match(html, /data-gh-table/);
      assert.match(html, /https:\/\/wegolden\.com\/ib\//);
      assert.doesNotMatch(html, /Iraq not included|لم يُدرج العراق|عراق شامل نمی‌شود/);
      const nav = html.match(/<nav class="main-nav"[\s\S]*?<\/ul>/)[0];
      assert.doesNotMatch(nav, /ib-weekly-cash-event/);
    }
    assert.match(readFileSync(join(out, 'fa/ib-weekly-cash-event/index.html'), 'utf8'), /تتر \(USDT\)/);
    assert.match(readFileSync(join(out, 'ar/ib-weekly-cash-event/terms/index.html'), 'utf8'), /الحسابات التسويقية الداخلية/);
    assert.match(readFileSync(join(out, 'ar/ib-weekly-cash-event/terms/index.html'), 'utf8'), /فترة حجز مدتها 14 يوماً/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('the preview worker rewrites the event and terms directories', () => {
  assert.deepEqual(eventRequest('/en/ib-weekly-cash-event'), { redirect: '/en/ib-weekly-cash-event/' });
  assert.deepEqual(eventRequest('/fa/ib-weekly-cash-event/terms'), { redirect: '/fa/ib-weekly-cash-event/terms/' });
  assert.deepEqual(eventRequest('/ar/ib-weekly-cash-event/terms/'), { pathname: '/ar/ib-weekly-cash-event/terms/index.html' });
  assert.equal(eventRequest('/en/index.html'), null);
});
