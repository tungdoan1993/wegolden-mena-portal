import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from '../build.js';
import { containsConfidential } from '../src/blog/confidential.js';
import { config } from '../src/config.js';
import { eventRequest } from '../src/assets-worker.js';
import { PAYOUT_STEPS } from '../src/ib-weekly-event/payout-steps.js';
import { countryFlag } from '../src/winners/flags.js';
import { selectWinners } from '../src/winners/load.js';
import { announceMonday, findWeek, formatAnnounceDate, goldenHour, isStale, maskName, parseSchemaVersion, poolRemaining, publicAlias, publicWinner, publicWinners } from '../public/assets/js/ib-weekly-event-logic.js';
import { sanitizeLeaderboard } from './sanitize-ib-weekly-leaderboard.mjs';

const ROOT = join(import.meta.dirname, '..');
const SAMPLE_PATH = join(ROOT, 'public/data/ib-weekly-event/current.json');

function keys(value, prefix = '') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return prefix ? [prefix] : [];
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
}

const ALIAS_RE = /WG-[A-Z0-9]{4}/;
const RANK_KEYS = new Set([
  'rank',
  'rank_week',
  'rank_tied',
  'position',
  'top3',
  'top_3',
  'meets_top_prize_minimum',
]);

/** Objects that put a WG- alias on the same record as a rank or top-3 field. */
export function aliasRankPairs(value, path = '$', found = []) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => aliasRankPairs(item, `${path}[${index}]`, found));
    return found;
  }
  if (!value || typeof value !== 'object') return found;
  const aliasKey = Object.entries(value).find(([, item]) => typeof item === 'string' && ALIAS_RE.test(item));
  const rankKey = Object.keys(value).find(
    (key) => RANK_KEYS.has(key) || ((key === 'category' || key === 'kind') && value[key] === 'top3'),
  );
  if (aliasKey && rankKey) found.push(`${path}: ${aliasKey[0]} + ${rankKey}`);
  for (const [key, item] of Object.entries(value)) aliasRankPairs(item, `${path}.${key}`, found);
  return found;
}

function jsonScripts(html) {
  const found = [];
  for (const match of html.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
    found.push(JSON.parse(match[1]));
  }
  return found;
}

function htmlAliasNearRank(html) {
  const hits = [];
  for (const match of html.matchAll(/WG-[A-Z0-9]{4}/g)) {
    const start = Math.max(0, match.index - 160);
    const window = html.slice(start, match.index + match[0].length + 160);
    if (/rank_week|rank_tied|"rank"|meets_top_prize|"top3"|top 3|المركز|رتبة|رتبه/i.test(window)) hits.push(window);
  }
  return hits;
}

test('names are masked by grapheme, including short words and extra spaces', () => {
  assert.equal(maskName('Ahmed Mohamed'), 'Ah*** Mo*****');
  assert.equal(maskName('  Ahmed   Mohamed  '), 'Ah*** Mo*****');
  assert.equal(maskName('A'), 'A');
  assert.equal(maskName('Li'), 'Li');
  assert.equal(maskName('أحمد محمد'), 'أح** مح**');
  assert.equal(maskName('لیلا کریمی'), 'لی** کر***');
  assert.equal(maskName('م'), 'م');
  assert.equal(maskName('Ah*** Mo*****'), 'Ah*** Mo*****');
});

test('a raw winner name is never rendered', () => {
  const leaked = {
    name: 'Ahmed Mohamed',
    email: 'ahmed@example.com',
    phone: '+201000000000',
    ib_code: 'IB12345',
    net: 5000,
    commission: 80,
    account: '100200300',
    name_masked: 'Ahmed Mohamed',
    week: 1,
    country: 'EG',
    category: 'top3',
    rank: 1,
    amount: 120,
  };
  const shown = publicWinner(leaked);
  const text = JSON.stringify(shown);
  assert.equal(shown.name_masked, 'Ah*** Mo*****');
  assert.equal(shown.country, 'EG');
  assert.equal(shown.amount, 120);
  assert.equal(Object.hasOwn(shown, 'name'), false);
  assert.doesNotMatch(text, /Ahmed|Mohamed|ahmed@example|201000000000|IB12345|5000|100200300/);
  assert.equal(publicWinner({ name: 'Ahmed Mohamed', week: 1, category: 'milestones', amount: 10 }), null);
});

test('a winner row drops a WG- alias and never ranks the alias itself', () => {
  const shown = publicWinner({
    week: 1,
    name_masked: 'Ah*** Mo*****',
    ib_code_masked: 'WG-7K3P',
    alias: 'WG-7K3P',
    country: 'IQ',
    category: 'top3',
    rank: 1,
    amount: 120,
  });
  assert.equal(shown.name_masked, 'Ah*** Mo*****');
  assert.equal(shown.country, 'IQ');
  assert.equal(shown.rank, 1);
  assert.equal(JSON.stringify(shown).includes('WG-'), false);
  assert.equal(
    publicWinner({ week: 1, name_masked: 'WG-7K3P', country: 'IQ', category: 'top3', rank: 1, amount: 120 }),
    null,
  );
});

test('week 1 winners are announced the Monday after the Sunday close', () => {
  const monday = announceMonday('2026-12-20T23:59:59+04:00');
  assert.equal(formatAnnounceDate(monday, 'en'), '21 December 2026');
  assert.match(formatAnnounceDate(monday, 'fa'), /[۰-۹]/);
});

test('public aliases are only WG- event codes', () => {
  assert.equal(publicAlias(' wg-7k3p '), 'WG-7K3P');
  assert.equal(publicAlias('WG-7K3PQ'), 'WG-7K3PQ');
  assert.equal(publicAlias('WG-7K3PQR'), '');
  assert.equal(publicAlias('WG-ILOU'), '');
  assert.equal(publicAlias('XY****12'), '');
  assert.equal(publicAlias('IB12345'), '');
  assert.equal(publicAlias('partner@example.com'), '');
});

test('the leaderboard script keeps aliases and drops staff and private fields', () => {
  const out = sanitizeLeaderboard({
    snapshot: { status: 'provisional', generated_at: '2026-12-15T10:30:00+04:00' },
    ibs: [
      {
        ib_code_masked: 'wg-7k3p',
        market: 'EG',
        qualified_clients_week: 2,
        rank_week: 1,
        rank_tied: false,
        meets_top_prize_minimum: true,
        record_status: 'provisional',
        net_qualifying_week_usd: 1500,
        ib_key: 'secret',
        golden_hour: { deposit_usd: 400 },
      },
      { ib_code_masked: 'IB9981', staff: true, market: 'IR' },
      { ib_code_masked: 'XY****12', market: 'SY' },
    ],
  });
  assert.deepEqual(out.ibs, [
    {
      ib_code_masked: 'WG-7K3P',
      market: 'EG',
      qualified_clients_week: 2,
      record_status: 'provisional',
    },
  ]);
  const text = JSON.stringify(out);
  assert.equal(text.includes('net_qualifying_week_usd'), false);
  assert.equal(text.includes('deposit_usd'), false);
  assert.equal(text.includes('ib_key'), false);
  assert.equal(text.includes('rank_week'), false);
  assert.equal(text.includes('rank_tied'), false);
  assert.equal(text.includes('meets_top_prize_minimum'), false);
  assert.deepEqual(aliasRankPairs(out), []);
});

test('public pages and public JSON never pair a WG- alias with a rank or top 3', () => {
  const leaked = aliasRankPairs({ ib_code_masked: 'WG-7K3P', rank_week: 1, category: 'top3' });
  assert.equal(leaked.length, 1);
  const dataDir = join(ROOT, 'public/data');
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, name.name);
      if (name.isDirectory()) walk(path);
      else if (name.name.endsWith('.json')) files.push(path);
    }
  };
  walk(dataDir);
  assert.ok(files.length > 0);
  for (const path of files) {
    assert.deepEqual(aliasRankPairs(JSON.parse(readFileSync(path, 'utf8'))), [], path);
  }
});

test('Iraq is a public country on the event page, winner cards, and the MENA list', () => {
  const labels = { en: 'Iraq', ar: 'العراق', fa: 'عراق' };
  for (const [lang, label] of Object.entries(labels)) {
    const dict = JSON.parse(readFileSync(join(ROOT, `src/i18n/${lang}.json`), 'utf8'));
    assert.equal(dict.pages['ib-weekly-cash-event'].countries.IQ, label);
    assert.equal(dict.winners.countries.IQ, label);
  }
  const regions = JSON.parse(readFileSync(join(ROOT, 'src/markets/global.json'), 'utf8')).winners.regions;
  assert.ok(regions.includes('IQ'));
  const picked = selectWinners(
    [{ name_masked: 'Sa*** Ha****', country: 'IQ', program: 'partners-league-s1', month: '2026-12' }],
    { regions },
  );
  assert.equal(picked.length, 1);
  assert.equal(picked[0].country, 'IQ');
  const flag = countryFlag('IQ');
  assert.match(flag, /#ce1126/);
  assert.doesNotMatch(flag, />IQ</);
  const row = publicWinner({
    week: 1,
    name_masked: 'Sa*** Ha****',
    country: 'IQ',
    category: 'milestones',
    amount: 15,
  });
  assert.equal(row.country, 'IQ');
});

test('schema 0.4 keeps an empty winners list, Iraq on ibs, and rank only on top 3', () => {
  const feed = JSON.parse(readFileSync(join(ROOT, 'tools/fixtures/ib-weekly-event/feed-0.4.json'), 'utf8'));
  assert.equal(feed.schema_version, '0.4');
  assert.deepEqual(feed.winners, []);
  assert.equal(feed.ibs[0].market, 'IQ');
  assert.equal(parseSchemaVersion(feed.schema_version).recognized, true);
  assert.equal(parseSchemaVersion(feed.schema_version).minor, 4);
  assert.deepEqual(publicWinners(feed), []);
  assert.equal(poolRemaining(feed.buckets), 1000);

  const board = sanitizeLeaderboard(feed);
  assert.deepEqual(board.ibs, [
    { ib_code_masked: 'WG-7K3P', market: 'IQ', qualified_clients_week: 2 },
  ]);
  assert.deepEqual(aliasRankPairs(board), []);

  const approved = {
    ...feed,
    winners: [
      { week: 1, name_masked: 'Ah*** Mo*****', country: 'EG', category: 'top3', rank: 1, amount: 120 },
      { week: 1, name_masked: 'Sa*** Ha****', country: 'IQ', category: 'milestones', amount: 15 },
      { week: 1, name_masked: 'لی** کر***', country: 'IR', category: 'golden_hour', amount: 20 },
      { week: 1, name_masked: 'أح** مح**', country: 'SY', category: 'milestones', rank: 2, amount: 10 },
    ],
  };
  const rows = publicWinners(approved);
  assert.equal(rows[0].country, 'EG');
  assert.equal(rows[0].rank, 1);
  assert.equal(rows[1].country, 'IQ');
  assert.equal(rows[1].category, 'milestones');
  assert.equal(Object.hasOwn(rows[1], 'rank'), false);
  assert.equal(rows[2].category, 'golden_hour');
  assert.equal(Object.hasOwn(rows[2], 'rank'), false);
  assert.equal(Object.hasOwn(rows[3], 'rank'), false);
  assert.deepEqual(aliasRankPairs(approved.winners), []);

  const older = JSON.parse(readFileSync(SAMPLE_PATH, 'utf8'));
  assert.equal(Object.hasOwn(older, 'schema_version'), false);
  assert.equal(parseSchemaVersion(older.schema_version).recognized, true);
  assert.deepEqual(publicWinners(older), []);

  const minor = { ...approved, schema_version: '0.9' };
  assert.equal(parseSchemaVersion('0.9').recognized, true);
  assert.equal(publicWinners(minor)[0].rank, 1);
  assert.equal(parseSchemaVersion('1.0').recognized, false);
  assert.deepEqual(publicWinners({ ...approved, schema_version: '1.0' }), []);
  assert.equal(parseSchemaVersion('0.4-beta').recognized, false);
  assert.deepEqual(publicWinners({ ...approved, schema_version: '0.4-beta' }), []);
  assert.doesNotMatch(readFileSync(join(ROOT, 'public/assets/js/ib-weekly-event.js'), 'utf8'), /public_winners/);
  assert.match(readFileSync(join(ROOT, 'src/pages/ib-weekly-cash-event.js'), 'utf8'), /\/data\/ib-weekly-event\/current\.json/);
});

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
  assert.equal(config.pages.includes('partner-league'), false);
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
    assert.doesNotMatch(sitemap, /ib-weekly-cash-event|partner-league/);
    const home = readFileSync(join(out, 'en/index.html'), 'utf8');
    assert.doesNotMatch(home, /ib-weekly-cash-event/);
    assert.match(home, /partner-league\//);
    assert.match(home, /Partner League — Season 1/);
    assert.match(home, /Weekly cash rewards for IBs/);
    assert.match(home, /All rewards are per official T&amp;C\./);
    assert.match(home, /class="live-dot"/);
    assert.doesNotMatch(home, /four-month|Season dates will be announced/);
    assert.doesNotMatch(readFileSync(join(out, 'ar/index.html'), 'utf8'), /أربعة أشهر|سيتم الإعلان عن مواعيد الموسم/);
    assert.match(readFileSync(join(out, 'ar/index.html'), 'utf8'), /دوري الشركاء — الموسم الأول/);
    assert.match(readFileSync(join(out, 'fa/index.html'), 'utf8'), /لیگ شرکا — فصل اول/);
    assert.doesNotMatch(readFileSync(join(out, 'fa/index.html'), 'utf8'), /چهارماهه|mascot-hamed-/);
    const clocks = {
      en: /Cairo/,
      ar: /القاهرة/,
      fa: /تهران/,
    };
    for (const lang of ['en', 'ar', 'fa']) {
      const html = readFileSync(join(out, lang, 'partner-league/index.html'), 'utf8');
      const terms = readFileSync(join(out, lang, 'partner-league/terms/index.html'), 'utf8');
      const old = readFileSync(join(out, lang, 'ib-weekly-cash-event/index.html'), 'utf8');
      const oldTerms = readFileSync(join(out, lang, 'ib-weekly-cash-event/terms/index.html'), 'utf8');
      const dir = lang === 'en' ? 'ltr' : 'rtl';
      assert.match(html, new RegExp(`<html lang="${lang}" dir="${dir}">`));
      assert.match(html, /noindex, nofollow/);
      assert.match(terms, /noindex, nofollow/);
      assert.match(html, /Weekly cash rewards for IBs|مكافآت نقدية أسبوعية مجزية لشركاء IB|هر هفته، پاداش‌های نقدی برای IBها/);
      assert.match(html, /Partner League — Season 1|دوري الشركاء — الموسم الأول|لیگ شرکا — فصل اول/);
      assert.doesNotMatch(html, /فورية|IB Weekly Cash Event|الحدث النقدي الأسبوعي|رویداد پاداش نقدی هفتگی/);
      assert.match(old, /noindex, nofollow/);
      assert.match(old, new RegExp(`http-equiv="refresh" content="0; url=https://wegoldenpartners.com/${lang}/partner-league/"`));
      assert.match(old, new RegExp(`rel="canonical" href="https://wegoldenpartners.com/${lang}/partner-league/"`));
      assert.match(oldTerms, new RegExp(`url=https://wegoldenpartners.com/${lang}/partner-league/terms/`));
      assert.match(html, clocks[lang]);
      assert.match(terms, clocks[lang]);
      assert.doesNotMatch(html, /data-sample|SAMPLE DATA|بيانات تجريبية|داده نمونه/);
      assert.doesNotMatch(terms, /data-sample|SAMPLE DATA|بيانات تجريبية|داده نمونه/);
      assert.doesNotMatch(`${html}\n${terms}`, /Wednesday|الأربعاء|چهارشنبه|hot cash/);
      assert.match(html, /Week 1 winners announced on 21 December 2026|يُعلَن فائزو الأسبوع 1 في|IBهای برتر هفتهٔ ۱ در/);
      assert.match(terms, /<bdi dir="ltr">\$120<\/bdi>/);
      assert.match(terms, /<bdi dir="ltr">\$1[13]0<\/bdi>/);
      assert.match(html, /10:30/);
      assert.match(html, /1–2 business days \(Dubai\) after we receive your payment details|خلال يوم إلى يومَي عمل \(حسب أيام العمل في دبي\)|۱ تا ۲ روز کاری \(روزهای کاری دبی\)/);
      assert.match(terms, /40% after a 14-day hold|40% بعد فترة حجز مدتها 14 يوماً|۴۰٪ پس از ۱۴ روز نگهداری/);
      assert.match(html, /id="pl-payout-steps"/);
      for (const step of PAYOUT_STEPS[lang]) assert.match(html, new RegExp(step.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.match(html, /18:00–19:00/);
      assert.match(html, /19:30–20:30/);
      assert.match(html, /data-gh-table/);
      assert.match(html, /https:\/\/wegolden\.com\/ib\//);
      assert.doesNotMatch(html, /Iraq not included|لم يُدرج العراق|عراق شامل نمی‌شود/);
      const nav = html.match(/<nav class="main-nav"[\s\S]*?<\/nav>/)[0];
      assert.doesNotMatch(nav, /ib-weekly-cash-event/);
      assert.match(nav, /class="live-pill live-pill--sm"/);
      assert.match(nav, /<ul class="nav-drop__list"/);
      assert.match(nav, /#goldflash/);
      assert.match(nav, /#bonus100/);
      assert.match(nav, /#bonus"/);
      assert.match(nav, /#freeswap/);
      assert.match(nav, /aria-expanded="false"/);
      const hq = { en: 'https://wegolden.com', ar: 'https://wegolden.com/ar', fa: 'https://wegolden.com/ir' };
      assert.match(nav, new RegExp(`href="${hq[lang]}/welcome-ib-reward/" target="_blank" rel="noopener"`));
      assert.match(nav, new RegExp(`href="${hq[lang]}/ib-power-rewards/" target="_blank" rel="noopener"`));
      assert.match(nav, /opens in a new tab|يفتح في علامة تبويب جديدة|در زبانه جدید باز می‌شود/);
      assert.match(html, /wegolden-tm-logo-yellow-440w\.webp/);
      assert.match(html, /wegolden-mark-yellow\.png/);
      assert.match(html, /rel="icon" href="[^"]*wegolden-app-icon-yellow\.png"/);
      assert.match(html, /og:image" content="https:\/\/wegoldenpartners\.com\/assets\/img\/og\/ib-weekly-cash-event\.webp"/);
      assert.match(html, /twitter:image" content="https:\/\/wegoldenpartners\.com\/assets\/img\/og\/ib-weekly-cash-event\.webp"/);
      assert.match(terms, /wegolden-tm-logo-yellow-440w\.webp/);
      assert.match(terms, /rel="icon" href="[^"]*wegolden-app-icon-yellow\.png"/);
      assert.doesNotMatch(terms, /ib-weekly-cash-event\.webp/);
      assert.doesNotMatch(terms, /mascot-hamed-/);
      assert.doesNotMatch(html, /scaleX\(-1\)/);
      assert.match(html, /class="live-pill live-pill--lg"/);
      assert.match(html, /<details class="pl-rules">/);
      assert.match(html, /KYC|التوثيق \(KYC\)|احراز هویت \(KYC\)/);
      assert.deepEqual(aliasRankPairs(JSON.parse(readFileSync(join(out, 'data/ib-weekly-event/current.json'), 'utf8'))), []);
      for (const script of jsonScripts(html)) assert.deepEqual(aliasRankPairs(script), []);
      assert.deepEqual(htmlAliasNearRank(html), []);
      const iraq = { en: /Iraq/, ar: /العراق/, fa: /عراق/ };
      assert.match(html, iraq[lang]);
      const openings = {
        en: 'Rewards are paid outside the IB wallet. After the weekly winners are confirmed, our sales team will contact each winner to collect payment details, and the reward is presented by WeGolden MENA management. IBs in Iran are paid in USDT.',
        ar: 'تُصرف المكافآت بشكل منفصل عن محفظة IB. بعد تأكيد الفائزين الأسبوعيين، يتواصل فريق المبيعات لدينا مع كل فائز للحصول على بيانات الدفع، ثم تتولى إدارة WeGolden MENA تسليم المكافأة. يُصرف 60% من المكافأة خلال يوم إلى يومَي عمل (حسب أيام العمل في دبي) من تاريخ استلام بيانات الدفع، وفقاً للشروط والأحكام الرسمية. ويحصل شركاء IB في إيران على مكافآتهم بعملة USDT.',
        fa: 'پاداش‌ها به کیف پول IB واریز نمی‌شوند و جداگانه پرداخت می‌شوند. پس از تأیید IBهای برتر هفته، تیم فروش ما برای دریافت اطلاعات پرداخت با هر یک از آن‌ها تماس می‌گیرد و پاداش از سوی مدیریت WeGolden MENA اهدا می‌شود. IBهای ایران پاداش خود را به صورت تتر (USDT) دریافت می‌کنند.',
      };
      assert.match(html, new RegExp(openings[lang].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert.match(terms, new RegExp(openings[lang].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      if (lang === 'en') {
        assert.match(html, /class="pl-season">Partner League — Season 1<\/p>\s*<p class="live-pill live-pill--lg">/);
        assert.match(html, /class="live-pill__word">LIVE</);
        assert.match(html, /\$4,000/);
        assert.match(html, /Self-referral/);
        assert.match(html, /<h1>Weekly cash rewards for IBs<\/h1>/);
      }
      if (lang === 'ar') {
        assert.match(html, /class="live-pill__word">مباشر</);
        assert.match(html, /يُعلَن فائزو الأسبوع 1 في/);
        assert.match(html, /4,000 دولار/);
        assert.match(html, /الإحالة الذاتية/);
      }
      if (lang === 'fa') {
        assert.match(html, /class="live-pill__word">زنده</);
        assert.match(html, /IBهای برتر هفتهٔ ۱ در/);
        for (const page of [html, terms]) {
          assert.doesNotMatch(page, /آی‌بی|برنده|صندوق|چهارشنبه|داده نمونه|داغ/);
          assert.doesNotMatch(page.replace(/برداشت/g, '').replace(/کاربرد/g, ''), /برد/);
          assert.equal((page.match(/کیف پول/g) || []).length, 1);
          assert.match(page, /پاداش‌ها به کیف پول IB واریز نمی‌شوند/);
        }
        assert.match(html, /۴٬۰۰۰ دلار/);
        assert.match(html, /معرفی خود/);
      }
      if (lang === 'en') {
        assert.match(html, /mascot-hamed-celebrating-240\.webp/);
        assert.doesNotMatch(html, /mascot-hamed-star-eyes/);
        assert.doesNotMatch(html, /mascot-hamed-standing/);
        assert.match(html, /class="mascot ib-hero__mascot"[^>]*alt=""[^>]*aria-hidden="true"/);
        assert.doesNotMatch(html.match(/mascot-hamed-celebrating\.png"[\s\S]{0,180}/)[0], /loading="lazy"/);
        assert.doesNotMatch(html, /pl-s1-/);
      }
      if (lang === 'fa') {
        assert.doesNotMatch(html, /mascot-hamed-/);
        assert.doesNotMatch(html, /pl-s1-/);
      }
      if (lang === 'ar') {
        assert.doesNotMatch(html, /mascot-hamed-/);
        assert.match(html, /pl-s1-hero-ar-600\.webp 600w, [^"]*pl-s1-hero-ar\.webp 1200w/);
        assert.match(html, /pl-s1-post-ar-540\.webp 540w, [^"]*pl-s1-post-ar\.webp 1080w/);
        assert.match(html, /class="pl-s1-hero"[\s\S]*fetchpriority="high"/);
        assert.match(html, /class="pl-s1-post"[\s\S]*loading="lazy"/);
        assert.match(html, /لافتة دوري الشركاء – الموسم الأول من WeGolden/);
        assert.match(html, /منشور دوري الشركاء – الموسم الأول من WeGolden/);
        assert.doesNotMatch(readFileSync(join(out, 'ar/partner-league/terms/index.html'), 'utf8'), /pl-s1-/);
      }
    }
    assert.match(readFileSync(join(out, 'en/index.html'), 'utf8'), /rel="icon" href="[^"]*wegolden-mark-yellow\.png"/);
    assert.ok(statSync(join(ROOT, 'public/assets/img/mascot/mascot-hamed-celebrating-240.webp')).size < 60 * 1024);
    for (const file of ['pl-s1-hero-ar.webp', 'pl-s1-hero-ar-600.webp', 'pl-s1-post-ar.webp', 'pl-s1-post-ar-540.webp']) {
      assert.ok(statSync(join(ROOT, 'public/assets/img/partner-league', file)).size < 250 * 1024, file);
    }
    for (const lang of ['en', 'ar', 'fa']) {
      for (const rel of ['partner-league/index.html', 'partner-league/terms/index.html']) {
        const page = readFileSync(join(out, lang, rel), 'utf8');
        if (lang !== 'ar') assert.doesNotMatch(page, /pl-s1-/);
        for (const tag of page.matchAll(/<img\b[^>]*>/g)) {
          const el = tag[0];
          if (/aria-hidden="true"/.test(el)) continue;
          const alt = el.match(/\balt="([^"]*)"/);
          assert.ok(alt && alt[1].trim(), `${lang}/${rel} img missing alt`);
        }
      }
    }
    assert.match(readFileSync(join(out, 'fa/partner-league/index.html'), 'utf8'), /تتر \(USDT\)/);
    assert.match(readFileSync(join(out, 'ar/partner-league/terms/index.html'), 'utf8'), /الحسابات التسويقية الداخلية/);
    assert.match(readFileSync(join(out, 'ar/partner-league/terms/index.html'), 'utf8'), /فترة حجز مدتها 14 يوماً/);
    const enPromo = readFileSync(join(out, 'en/promotions.html'), 'utf8');
    const arPromo = readFileSync(join(out, 'ar/promotions.html'), 'utf8');
    const faPromo = readFileSync(join(out, 'fa/promotions.html'), 'utf8');
    assert.match(enPromo, /role="tablist"/);
    assert.doesNotMatch(enPromo, /id="panel-ib" hidden/);
    assert.match(enPromo, /Trader promotions/);
    assert.match(enPromo, /IB promotions/);
    assert.match(enPromo, /Weekly cash rewards for IBs/);
    assert.match(enPromo, /All rewards are per official T&amp;C\./);
    assert.match(enPromo, /not guaranteed income/);
    assert.match(enPromo, /\$300/);
    assert.match(enPromo, /20% Tradable Bonus/);
    assert.match(arPromo, /عروض للمتداولين/);
    assert.match(arPromo, /عروض لشركاء IB/);
    assert.match(arPromo, /مكافآت نقدية أسبوعية مجزية لشركاء IB/);
    assert.doesNotMatch(arPromo, /فورية/);
    assert.match(faPromo, /پروموشن‌های ویژه‌ی تریدرها/);
    assert.match(faPromo, /پروموشن‌های ویژه‌ی IBها/);
    assert.match(faPromo, /هر هفته، پاداش‌های نقدی برای IBها/);
    assert.match(enPromo, /mascot-hamed-celebrating/);
    assert.doesNotMatch(faPromo, /mascot-hamed-/);
    const pages = [];
    const walkHtml = (dir) => {
      for (const name of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, name.name);
        if (name.isDirectory()) walkHtml(path);
        else if (name.name.endsWith('.html')) pages.push(path);
      }
    };
    walkHtml(out);
    assert.ok(pages.length > 0);
    const paidToWallet = /Paid to the IB wallet|paid to your IB wallet|Payouts to IB wallet|تُدفع إلى محفظة|الدفع إلى محفظة|پرداخت به کیف پول آی‌بی است|پرداخت به کیف پول IB،/i;
    for (const path of pages) {
      const page = readFileSync(path, 'utf8');
      assert.deepEqual(htmlAliasNearRank(page), [], path);
      for (const script of jsonScripts(page)) assert.deepEqual(aliasRankPairs(script), [], path);
      assert.doesNotMatch(page, paidToWallet, path);
    }
    for (const file of ['partner-catalogue-en.html', 'partner-catalogue-ar.html', 'partner-catalogue-fa.html']) {
      const page = readFileSync(join(ROOT, 'public/brochure', file), 'utf8');
      assert.doesNotMatch(page, paidToWallet, file);
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('a drafts build may show the sample banner that production omits', async () => {
  const out = mkdtempSync(join(tmpdir(), 'wg-ib-draft-'));
  try {
    await build({ out, root: ROOT, drafts: true, now: new Date('2026-12-14T22:00:00+04:00') });
    const html = readFileSync(join(out, 'en/partner-league/index.html'), 'utf8');
    assert.match(html, /data-sample/);
    assert.match(html, /SAMPLE DATA/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('the live pill is a reusable pulse that stays solid without motion', () => {
  const css = readFileSync(join(ROOT, 'public/assets/css/components.css'), 'utf8');
  assert.match(css, /\.live-pill \{/);
  assert.match(css, /background: #e5372b/);
  assert.match(css, /animation: live-pill-ping 1\.2s ease-out infinite/);
  const reduced = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reduced, /\.live-pill__dot::after/);
  assert.match(reduced, /animation: none/);
  assert.match(reduced, /opacity: 1/);
  assert.doesNotMatch(reduced, /opacity: 0/);
});

test('the preview worker rewrites the event and terms directories', () => {
  assert.deepEqual(eventRequest('/en/partner-league'), { redirect: '/en/partner-league/' });
  assert.deepEqual(eventRequest('/en/ib-weekly-cash-event'), { redirect: '/en/ib-weekly-cash-event/' });
  assert.deepEqual(eventRequest('/fa/ib-weekly-cash-event/terms'), { redirect: '/fa/ib-weekly-cash-event/terms/' });
  assert.deepEqual(eventRequest('/ar/partner-league/terms/'), { pathname: '/ar/partner-league/terms/index.html' });
  assert.deepEqual(eventRequest('/ar/ib-weekly-cash-event/terms/'), { pathname: '/ar/ib-weekly-cash-event/terms/index.html' });
  assert.equal(eventRequest('/en/index.html'), null);
});
