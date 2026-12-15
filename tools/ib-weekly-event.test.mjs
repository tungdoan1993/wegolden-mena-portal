import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from '../build.js';
import { containsConfidential } from '../src/blog/confidential.js';
import { config } from '../src/config.js';
import { eventRequest } from '../src/assets-worker.js';
import { announceMonday, findWeek, formatAnnounceDate, goldenHour, isStale, maskName, poolRemaining, publicAlias, publicWinner } from '../public/assets/js/ib-weekly-event-logic.js';
import { sanitizeLeaderboard } from './sanitize-ib-weekly-leaderboard.mjs';

const ROOT = join(import.meta.dirname, '..');
const SAMPLE_PATH = join(ROOT, 'public/data/ib-weekly-event/current.json');

function keys(value, prefix = '') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return prefix ? [prefix] : [];
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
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
      rank_week: 1,
      rank_tied: false,
      meets_top_prize_minimum: true,
      record_status: 'provisional',
    },
  ]);
  assert.equal(JSON.stringify(out).includes('net_qualifying_week_usd'), false);
  assert.equal(JSON.stringify(out).includes('deposit_usd'), false);
  assert.equal(JSON.stringify(out).includes('ib_key'), false);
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
    assert.match(home, /Weekly hot cash rewards for IBs/);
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
      assert.match(html, /Weekly hot cash rewards for IBs|مكافآت نقدية أسبوعية مجزية لشركاء IB|هر هفته، پاداش‌های نقدی داغ برای IBها/);
      assert.match(html, /Partner League — Season 1|دوري الشركاء — الموسم الأول|لیگ شرکا — فصل اول/);
      assert.doesNotMatch(html, /فورية|IB Weekly Cash Event|الحدث النقدي الأسبوعي|رویداد پاداش نقدی هفتگی/);
      assert.match(old, /noindex, nofollow/);
      assert.match(old, new RegExp(`http-equiv="refresh" content="0; url=https://wegoldenpartners.com/${lang}/partner-league/"`));
      assert.match(old, new RegExp(`rel="canonical" href="https://wegoldenpartners.com/${lang}/partner-league/"`));
      assert.match(oldTerms, new RegExp(`url=https://wegoldenpartners.com/${lang}/partner-league/terms/`));
      assert.match(html, clocks[lang]);
      assert.match(terms, clocks[lang]);
      assert.match(html, /SAMPLE DATA|بيانات تجريبية|داده نمونه/);
      assert.match(html, /Week 1 winners announced on 21 December 2026|يُعلَن فائزو الأسبوع 1 في|برندگان هفتهٔ ۱ در/);
      assert.match(terms, /<bdi dir="ltr">\$120<\/bdi>/);
      assert.match(terms, /<bdi dir="ltr">\$1[13]0<\/bdi>/);
      assert.match(html, /10:30/);
      assert.match(html, /1–2 business days \(Dubai working days\)|خلال يوم إلى يومَي عمل \(حسب أيام العمل في دبي\)|۱ تا ۲ روز کاری \(روزهای کاری دبی\)/);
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
      if (lang === 'en') {
        assert.match(html, /class="pl-season">Partner League — Season 1<\/p>\s*<p class="live-pill live-pill--lg">/);
        assert.match(html, /class="live-pill__word">LIVE</);
        assert.match(html, /\$4,000/);
        assert.match(html, /Self-referral/);
        assert.match(html, /<h1>Weekly hot cash rewards for IBs<\/h1>/);
      }
      if (lang === 'ar') {
        assert.match(html, /class="live-pill__word">مباشر</);
        assert.match(html, /يُعلَن فائزو الأسبوع 1 في/);
        assert.match(html, /4,000 دولار/);
        assert.match(html, /الإحالة الذاتية/);
      }
      if (lang === 'fa') {
        assert.match(html, /class="live-pill__word">زنده</);
        assert.match(html, /برندگان هفتهٔ ۱ در/);
        assert.match(html, /۴٬۰۰۰ دلار/);
        assert.match(html, /معرفی خود/);
      }
      if (lang === 'fa') {
        assert.doesNotMatch(html, /mascot-hamed-/);
      } else {
        assert.match(html, /mascot-hamed-celebrating-240\.webp/);
        assert.doesNotMatch(html, /mascot-hamed-star-eyes/);
        assert.doesNotMatch(html, /mascot-hamed-standing/);
        assert.match(html, /class="mascot ib-hero__mascot"[^>]*alt=""[^>]*aria-hidden="true"/);
        assert.doesNotMatch(html.match(/mascot-hamed-celebrating\.png"[\s\S]{0,180}/)[0], /loading="lazy"/);
      }
    }
    assert.match(readFileSync(join(out, 'en/index.html'), 'utf8'), /rel="icon" href="[^"]*wegolden-mark-yellow\.png"/);
    assert.ok(statSync(join(ROOT, 'public/assets/img/mascot/mascot-hamed-celebrating-240.webp')).size < 60 * 1024);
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
    assert.match(enPromo, /Weekly hot cash rewards for IBs/);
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
    assert.match(faPromo, /هر هفته، پاداش‌های نقدی داغ برای IBها/);
    assert.match(enPromo, /mascot-hamed-celebrating/);
    assert.doesNotMatch(faPromo, /mascot-hamed-/);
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
