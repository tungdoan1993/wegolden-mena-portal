import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from '../build.js';
import { config } from '../src/config.js';
import { assertPreparedEditions, loadMarkets, loadPreparedEditions } from '../src/markets/load.js';
import { mergeMarket, promoIsLive, resolvePromos, topbarSentence } from '../src/markets/resolve.js';

const ROOT = join(import.meta.dirname, '..');
const DUBAI_29 = new Date('2026-11-29T10:00:00+04:00');

const SENTENCE = {
  en: '2026 promotions: $300 GoldFlash bonus · 20% Tradable Bonus · 100% non-tradable margin bonus · swap-free trading.',
  ar: 'عروض 2026: بونص GoldFlash بقيمة 300$ · بونص 20% القابل للتداول · بونص هامش 100% غير قابل للتداول · تداول بدون تبييت.',
  fa: 'پروموشن‌های ۲۰۲۶: بونوس ۳۰۰ دلاری GoldFlash · بونوس ۲۰٪ قابل معامله · بونوس مارجین ۱۰۰٪ غیرقابل معامله · معامله بدون سواپ.',
};

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function dictionary(lang) {
  return readJson(join(ROOT, 'src/i18n', `${lang}.json`));
}

function promo(overrides = {}) {
  return {
    id: 'sample',
    enabled: true,
    start: null,
    end: null,
    markets: ['global'],
    copy: { strip: 'promos.items.sample', topbar: 'topbar.fragments.sample' },
    ...overrides,
  };
}

function sampleCopy(title = 'sample') {
  return {
    topbar: { prefix: 'P: ', separator: ' · ', suffix: '.', fragments: { sample: title, other: 'other' } },
    promos: {
      items: {
        sample: { icon: 'trophy', tag: 'Tag', value: '1', title, body: 'Body' },
        other: { icon: 'coins', tag: 'Tag', value: '2', title: 'other', body: 'Body' },
      },
    },
  };
}

test('Iran inherits global until ir.json declares an override', () => {
  const global = readJson(join(ROOT, 'src/markets/global.json'));
  const ir = mergeMarket(global, readJson(join(ROOT, 'src/markets/ir.json')));
  assert.deepEqual(ir.promotions, global.promotions);
  assert.equal(global.winners.regions.includes('IR'), false);
  assert.equal(global.winners.regions.includes('EG'), true);
  assert.deepEqual(ir.winners.regions, ['IR']);

  const merged = mergeMarket(
    { promotions: [{ id: 'a' }], note: { keep: 'yes', change: 'old' } },
    { note: { change: 'new', extra: 'added' } },
  );
  assert.deepEqual(merged.promotions, [{ id: 'a' }]);
  assert.deepEqual(merged.note, { keep: 'yes', change: 'new', extra: 'added' });

  const replaced = mergeMarket({ promotions: [{ id: 'a' }, { id: 'b' }] }, { promotions: [{ id: 'only' }] });
  assert.deepEqual(replaced.promotions, [{ id: 'only' }]);
});

test('a promo is live only when enabled, in market, and inside the Dubai window', () => {
  const today = '2026-11-29';
  const live = promo();
  assert.equal(promoIsLive(live, { market: 'global', today }), true);
  assert.equal(promoIsLive(live, { market: 'ir', today }), false);
  assert.equal(promoIsLive(promo({ enabled: false }), { market: 'global', today }), false);
  assert.equal(promoIsLive(promo({ markets: ['ir'] }), { market: 'ir', today }), true);
  assert.equal(promoIsLive(promo({ start: '2026-11-29', end: '2026-11-29' }), { market: 'global', today }), true);
  assert.equal(promoIsLive(promo({ start: '2026-11-30' }), { market: 'global', today }), false);
  assert.equal(promoIsLive(promo({ end: '2026-11-28' }), { market: 'global', today }), false);

  const hidden = resolvePromos(
    {
      promotions: [
        promo({ id: 'iran', markets: ['ir'], copy: { strip: 'promos.items.other', topbar: 'topbar.fragments.other' } }),
        promo({ id: 'sample', enabled: false }),
        promo({ id: 'sample-old', end: '2020-01-01', copy: { strip: 'promos.items.sample', topbar: 'topbar.fragments.sample' } }),
      ],
    },
    { market: 'global', t: sampleCopy(), now: DUBAI_29 },
  );
  assert.deepEqual(hidden.map((item) => item.id), []);

  const iranOnly = resolvePromos(
    { promotions: [promo({ markets: ['ir'] })] },
    { market: 'ir', t: sampleCopy('IR-ONLY'), now: DUBAI_29 },
  );
  assert.deepEqual(iranOnly.map((item) => item.title), ['IR-ONLY']);
  assert.equal(
    resolvePromos({ promotions: [promo({ markets: ['ir'] })] }, { market: 'global', t: sampleCopy(), now: DUBAI_29 }).length,
    0,
  );
});

test('Dubai midnight, not UTC midnight, opens and closes the campaign dates', () => {
  const global = readJson(join(ROOT, 'src/markets/global.json'));
  const en = dictionary('en');
  const ids = (now) => resolvePromos(global, { market: 'global', t: en, now }).map((item) => item.id);
  assert.deepEqual(ids(new Date('2025-12-31T19:30:00Z')), []);
  assert.deepEqual(ids(new Date('2025-12-31T20:30:00Z')), ['goldflash', 'bonus', 'bonus100', 'freeswap']);
  assert.deepEqual(ids(new Date('2026-12-31T19:30:00Z')), ['goldflash', 'bonus', 'bonus100', 'freeswap']);
  assert.deepEqual(ids(new Date('2026-12-31T20:30:00Z')), []);
});

test('the live promos keep the current topbar sentence on every edition', () => {
  const markets = loadMarkets({ root: ROOT, drafts: false });
  assert.deepEqual(
    markets.global.promotions.map((item) => item.id),
    ['goldflash', 'bonus', 'bonus100', 'freeswap'],
  );
  assert.deepEqual(markets.ir.promotions.map((item) => item.id), ['goldflash', 'bonus', 'bonus100', 'freeswap']);
  for (const lang of ['en', 'ar', 'fa']) {
    const market = lang === 'fa' ? 'ir' : 'global';
    const t = dictionary(lang);
    const promos = resolvePromos(markets[market], { market, t, now: DUBAI_29 });
    assert.deepEqual(promos.map((item) => item.id), ['goldflash', 'bonus', 'bonus100', 'freeswap']);
    assert.equal(promos[0].icon, 'trophy');
    assert.equal(promos[1].value, t.promos.items.bonus.value);
    assert.equal(promos[2].value, t.promos.items.bonus100.value);
    assert.equal(promos[3].title, t.promos.items.freeswap.title);
    assert.equal(topbarSentence(promos, t), SENTENCE[lang]);
  }
});

test('invalid promo config fails before render', () => {
  const t = sampleCopy();
  assert.throws(() => resolvePromos({ promotions: [promo({ id: 'Bad Id' })] }, { market: 'global', t }), /lowercase words/);
  assert.throws(() => resolvePromos({ promotions: [promo(), promo()] }, { market: 'global', t }), /duplicate promo id "sample"/);
  assert.throws(() => resolvePromos({ promotions: [promo({ start: '2026-02-01', end: '2026-01-01' })] }, { market: 'global', t }), /start is after end/);
  assert.throws(
    () => resolvePromos({ promotions: [promo({ copy: { strip: 'promos.items.missing', topbar: 'topbar.fragments.sample' } })] }, { market: 'global', t }),
    /missing i18n promos.items.missing/,
  );
});

test('Kurdish is configured and disabled, with no published edition', () => {
  const markets = loadMarkets({ root: ROOT, drafts: false });
  const prepared = loadPreparedEditions({
    root: ROOT,
    markets,
    languages: config.languages,
    editions: config.editions,
  });
  assert.equal(config.languages.includes('ckb'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(config.editions, 'ckb'), false);
  assert.equal(prepared.ckb.enabled, false);
  assert.equal(prepared.ckb.market, 'global');
  assert.throws(
    () =>
      assertPreparedEditions(
        { ckb: { enabled: true, market: 'global' } },
        { markets, languages: config.languages, editions: config.editions },
      ),
    /enabled/,
  );
  assert.throws(
    () =>
      assertPreparedEditions(
        { ckb: { enabled: false, market: 'global' } },
        { markets, languages: ['en', 'ar', 'fa', 'ckb'], editions: config.editions },
      ),
    /disabled/,
  );
});

test('production build keeps /fa/, the live promos, and omits draft fixtures', async () => {
  const out = mkdtempSync(join(tmpdir(), 'wg-markets-'));
  await build({ out, root: ROOT, now: DUBAI_29 });
  for (const lang of ['en', 'ar', 'fa']) {
    const home = readFileSync(join(out, lang, 'index.html'), 'utf8');
    const gold = readFileSync(join(out, lang, 'promotions/goldflash.html'), 'utf8');
    const partner = readFileSync(join(out, lang, 'partner-area.html'), 'utf8');
    const sentence = new RegExp(SENTENCE[lang].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    assert.match(home, sentence);
    assert.match(home, /href="promotions\/goldflash\.html"/);
    assert.match(home, /href="promotions\/bonus\.html"/);
    assert.match(home, /href="promotions\/bonus100\.html"/);
    assert.match(home, /href="promotions\/freeswap\.html"/);
    assert.doesNotMatch(home, /promotions\.html/);
    assert.doesNotMatch(home, /WG-FIXTURE/);
    assert.match(gold, /id="goldflash"/);
    assert.match(readFileSync(join(out, lang, 'promotions/bonus.html'), 'utf8'), /id="bonus"/);
    assert.match(readFileSync(join(out, lang, 'promotions/bonus100.html'), 'utf8'), /id="bonus100"/);
    assert.match(readFileSync(join(out, lang, 'promotions/freeswap.html'), 'utf8'), /id="freeswap"/);
    assert.match(gold, sentence);
    assert.doesNotMatch(partner, /section--promos/);
    assert.match(partner, new RegExp(SENTENCE[lang].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.doesNotMatch(home, /wegoldenpartners\.com\/ir\//);
  }
  assert.equal(existsSync(join(out, 'ckb')), false);
  const en = readFileSync(join(out, 'en/index.html'), 'utf8');
  assert.match(en, /hreflang="fa" href="https:\/\/wegoldenpartners.com\/fa\/index.html"/);
  assert.match(en, /hreflang="ar" href="https:\/\/wegoldenpartners.com\/ar\/index.html"/);
  assert.match(en, /hreflang="en" href="https:\/\/wegoldenpartners.com\/en\/index.html"/);
  assert.match(en, /hreflang="x-default" href="https:\/\/wegoldenpartners.com\/en\/index.html"/);
  rmSync(out, { recursive: true, force: true });
});

test('draft fixtures: Iran-only on /fa/, global on all three, disabled and out-of-window nowhere', async () => {
  const out = mkdtempSync(join(tmpdir(), 'wg-markets-draft-'));
  await build({ out, drafts: true, root: ROOT, now: DUBAI_29 });
  const pages = ['index'];
  for (const page of pages) {
    const html = Object.fromEntries(['en', 'ar', 'fa'].map((lang) => [lang, readFileSync(join(out, lang, `${page}.html`), 'utf8')]));
    assert.match(html.fa, /WG-FIXTURE-IRAN-ONLY/);
    assert.doesNotMatch(html.en, /WG-FIXTURE-IRAN-ONLY/);
    assert.doesNotMatch(html.ar, /WG-FIXTURE-IRAN-ONLY/);
    for (const lang of ['en', 'ar', 'fa']) {
      assert.match(html[lang], /WG-FIXTURE-GLOBAL/);
      assert.doesNotMatch(html[lang], /WG-FIXTURE-DISABLED/);
      assert.doesNotMatch(html[lang], /WG-FIXTURE-EXPIRED/);
      assert.doesNotMatch(html[lang], /WG-FIXTURE-FUTURE/);
    }
  }
  assert.match(readFileSync(join(out, 'fa/index.html'), 'utf8'), /href="\.\.\/fa\/index.html"|hreflang="fa"/);
  assert.doesNotMatch(readFileSync(join(out, 'sitemap.xml'), 'utf8'), /\/ir\//);
  rmSync(out, { recursive: true, force: true });
});
