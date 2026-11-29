import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from '../build.js';
import { loadMarkets } from '../src/markets/load.js';
import { MASKED_NAME, WINNER_LIMIT, WinnersBuildError, loadWinners, selectWinners, sensitiveKind, winnerRegions } from '../src/winners/load.js';
import { renderWinners } from '../src/winners/render.js';

const ROOT = join(import.meta.dirname, '..');
const FIXTURE = join(ROOT, 'tools/fixtures/winners');
const en = JSON.parse(readFileSync(join(ROOT, 'src/i18n/en.json'), 'utf8'));

function tempRoot() {
  return mkdtempSync(join(tmpdir(), 'wg-winners-'));
}

/** Build a reward figure at runtime so the test source does not contain the hashed amount. */
function reward(whole, fraction) {
  return `$${whole},${fraction}`;
}

function winner(overrides = {}) {
  return {
    name_masked: 'Moh***d A.',
    country: 'EG',
    program: 'power-rewards',
    tier: 'Gold',
    amount_usd: 500,
    consent: 'yes',
    ...overrides,
  };
}

function writeMonth(dir, month, doc = {}) {
  mkdirSync(dir, { recursive: true });
  const data = {
    month,
    approved_by: 'Martin',
    approved_at: '2026-12-05',
    winners: [winner()],
    ...doc,
  };
  writeFileSync(join(dir, `${month}.json`), `${JSON.stringify(data, null, 2)}\n`);
}

function ctx(cards, page = 'partners') {
  return {
    t: en,
    lang: 'en',
    page,
    href: (p) => `${p}.html`,
    winners: { cards },
  };
}

function winnerCards(html) {
  return html.match(/<article class="card winner-card"/g) || [];
}

function winnersSection(html) {
  const start = html.indexOf('id="latest-winners"');
  if (start < 0) return '';
  const end = html.indexOf('</section>', start);
  return html.slice(start, end);
}

function fails(dir, check) {
  assert.throws(
    () => loadWinners({ roots: [dir], root: dir }),
    (error) => {
      assert.ok(error instanceof WinnersBuildError);
      check(error.message);
      return true;
    },
  );
}

test('masked names need *** in the given name and a single capital initial', () => {
  for (const name of ['Moh***d A.', 'Exa***e A.', 'Al***i M.']) assert.equal(MASKED_NAME.test(name), true);
  for (const name of ['Mohammed A.', 'Moh***d AB.', 'Moh***d a.', 'Moh***d A', 'Moh***d  A.', '***d A.', 'Moh*** A.', 'Moh***d A. extra']) {
    assert.equal(MASKED_NAME.test(name), false, name);
  }
});

test('winner files reject emails, phone numbers, and IB IDs, and keep dates and short notes', () => {
  assert.equal(sensitiveKind('winner@example.com'), 'email');
  assert.equal(sensitiveKind('call 01001234567'), 'phone');
  assert.equal(sensitiveKind('+971 50 123 4567'), 'phone');
  assert.equal(sensitiveKind('050-123-4567'), 'phone');
  assert.equal(sensitiveKind('۰۹۱۲۱۲۳۴۵۶۷'), 'phone');
  assert.equal(sensitiveKind('ref IB102938'), 'ib-id');
  assert.equal(sensitiveKind('IB-44021'), 'ib-id');
  assert.equal(sensitiveKind('2026-12-05'), '');
  assert.equal(sensitiveKind('2026-11'), '');
  assert.equal(sensitiveKind('120 guests'), '');
  assert.equal(sensitiveKind('Cairo'), '');
  assert.equal(sensitiveKind('Moh***d A.'), '');
});

test('validation fails the build without echoing the private value', () => {
  const dir = tempRoot();
  writeMonth(dir, '2026-09', { winners: [winner({ name_masked: 'Mohammed Ali' })] });
  fails(dir, (message) => {
    assert.match(message, /name_masked must be a masked given name/);
    assert.doesNotMatch(message, /Mohammed/);
  });

  writeMonth(dir, '2026-09', { winners: [winner({ note: 'winner@example.com' })] });
  fails(dir, (message) => {
    assert.match(message, /looks like an email address/);
    assert.doesNotMatch(message, /winner@example.com/);
  });

  writeMonth(dir, '2026-09', { winners: [winner({ note: '01001234567' })] });
  fails(dir, (message) => {
    assert.match(message, /looks like a phone number/);
    assert.doesNotMatch(message, /01001234567/);
  });

  writeMonth(dir, '2026-09', { winners: [winner({ note: '+971 50 123 4567' })] });
  fails(dir, (message) => {
    assert.match(message, /looks like a phone number/);
    assert.doesNotMatch(message, /971/);
  });

  writeMonth(dir, '2026-09', { winners: [winner({ city: 'IB102938' })] });
  fails(dir, (message) => {
    assert.match(message, /looks like an IB ID/);
    assert.doesNotMatch(message, /102938/);
  });

  const secret = reward(6, 250);
  writeMonth(dir, '2026-09', { winners: [winner({ note: `paid ${secret}` })] });
  fails(dir, (message) => {
    assert.match(message, /confidential reward figure/);
    assert.doesNotMatch(message, /\$\d/);
    assert.equal(message.includes(secret), false);
  });
  rmSync(dir, { recursive: true, force: true });
});

test('unapproved files and consent no are omitted, and an incomplete approval fails', () => {
  const dir = tempRoot();
  writeMonth(dir, '2026-11', {
    approved_by: '',
    approved_at: '',
    winners: [winner({ name_masked: 'Aaa***a Z.' }), winner({ name_masked: 'Bbb***b Y.', consent: 'no' })],
  });
  const hidden = loadWinners({ roots: [dir], root: dir });
  assert.equal(hidden.cards.length, 0);
  assert.equal(hidden.skipped[0].reason, 'not approved');

  writeMonth(dir, '2026-11', { approved_by: 'Martin', approved_at: '' });
  fails(dir, (message) => assert.match(message, /approved_by and approved_at must both be set/));
  rmSync(dir, { recursive: true, force: true });
});

test('top order is newest month then file order, and rank is rejected', () => {
  const { cards, skipped } = loadWinners({ roots: [FIXTURE], root: ROOT, drafts: true });
  assert.equal(skipped.length, 0);
  assert.ok(cards.length > WINNER_LIMIT);
  assert.equal(cards[0].name_masked, 'Exa***e A.');
  assert.equal(cards[0].month, '2026-11');
  assert.equal(cards[0].amount_usd, 640);
  assert.ok(cards.some((card) => card.amount_usd === 990 && card.name_masked === 'Nad***a R.'));
  assert.equal(cards.find((card) => card.country === 'SY').program, 'office-support');
  assert.equal(cards.find((card) => card.program === 'office-support').amount_usd, null);
  assert.equal(cards.find((card) => card.program === 'event-sponsorship').amount_usd, null);
  assert.equal(cards.some((card) => card.name_masked === 'Hid***n G.'), false);
  const october = cards.filter((card) => card.month === '2026-10');
  assert.equal(october[0].name_masked, 'Ira***n S.');
  assert.ok(cards.findIndex((card) => card.month === '2026-10') > cards.findIndex((card) => card.month === '2026-11'));

  const preview = loadWinners({ roots: [FIXTURE], root: ROOT, drafts: false });
  assert.equal(preview.cards.length, 0);
  assert.match(preview.skipped.map((item) => item.reason).join(' '), /example/);

  const dir = tempRoot();
  writeMonth(dir, '2026-09', { winners: [winner({ rank: 1 })] });
  fails(dir, (message) => {
    assert.match(message, /rank is not a schema field/);
    assert.match(message, /winners array order/);
  });
  rmSync(dir, { recursive: true, force: true });
});

test('each edition keeps its market regions and at most 5 cards, in file order', () => {
  const markets = loadMarkets({ root: ROOT, drafts: false });
  const globalRegions = winnerRegions(markets.global, 'global');
  const iranRegions = winnerRegions(markets.ir, 'ir');
  assert.equal(globalRegions.includes('IR'), false);
  assert.equal(globalRegions.includes('EG'), true);
  assert.deepEqual(iranRegions, ['IR']);
  assert.equal(WINNER_LIMIT, 5);

  const { cards } = loadWinners({ roots: [FIXTURE], root: ROOT, drafts: true });
  const mena = selectWinners(cards, { regions: globalRegions });
  const iran = selectWinners(cards, { regions: iranRegions });
  assert.deepEqual(
    mena.map((card) => card.name_masked),
    ['Exa***e A.', 'Sam***h B.', 'Lea***a C.', 'Yas***n E.', 'Kar***m F.'],
  );
  assert.ok(mena.every((card) => card.country !== 'IR'));
  assert.equal(mena.some((card) => card.name_masked === 'Nad***a R.'), false);
  assert.deepEqual(
    iran.map((card) => card.name_masked),
    ['Nor***n D.', 'Par***a L.', 'Rez***a M.', 'Sar***h N.', 'Nil***a O.'],
  );
  assert.ok(iran.every((card) => card.country === 'IR'));
  assert.equal(iran.some((card) => card.name_masked === 'Kim***a P.'), false);
  assert.equal(iran.some((card) => card.name_masked === 'Ira***n S.'), false);

  assert.deepEqual(selectWinners(cards, { regions: [] }), []);
  assert.equal(renderWinners(ctx(selectWinners(cards, { regions: [] }))), '');
  assert.throws(() => winnerRegions({ winners: { regions: ['IR', 'IR'] } }, 'ir'), /more than once/);
  assert.throws(() => winnerRegions({}, 'global'), /winners.regions must be an array/);
});

test('support cards never render an amount, and unknown countries fall back to the code', () => {
  const office = renderWinners(
    ctx([
      {
        name_masked: 'Yas***n E.',
        country: 'SY',
        program: 'office-support',
        tier: 'Gold',
        city: 'Damascus <b>',
        amount_usd: 8642,
        month: '2026-11',
      },
    ]),
  );
  assert.match(office, /Office support partner - /);
  assert.match(office, /Damascus/);
  assert.match(office, /Syria/);
  assert.doesNotMatch(office, /8642/);
  assert.doesNotMatch(office, /\$/);
  assert.doesNotMatch(office, /<b>/);
  assert.match(office, /&lt;b&gt;/);
  assert.equal(renderWinners(ctx([])), '');

  const event = renderWinners(
    ctx([
      {
        name_masked: 'Kar***m F.',
        country: 'ZZ',
        program: 'event-sponsorship',
        tier: 'Gold',
        city: 'Amman',
        note: '120 guests',
        amount_usd: 7777,
        month: '2026-11',
      },
    ]),
  );
  assert.match(event, /Event sponsored - /);
  assert.match(event, /Amman/);
  assert.match(event, /120 guests/);
  assert.match(event, />ZZ</);
  assert.doesNotMatch(event, /7777/);

  const iran = renderWinners(
    ctx([
      {
        name_masked: 'Nor***n D.',
        country: 'IR',
        program: 'power-rewards',
        tier: 'Gold',
        amount_usd: 400,
        month: '2026-11',
      },
    ]),
  );
  assert.match(iran, /Iran/);
  assert.match(iran, /\$400/);
  assert.doesNotMatch(iran, /winners-filters/);
});

test('production build omits the block and the draft fixture, and keeps the public opt-out', async () => {
  const out = tempRoot();
  await build({ out, root: ROOT });
  for (const lang of ['en', 'ar', 'fa']) {
    for (const page of ['partners', 'promotions']) {
      const html = readFileSync(join(out, lang, `${page}.html`), 'utf8');
      assert.doesNotMatch(html, /id="latest-winners"/);
      assert.doesNotMatch(html, /Exa\*\*\*e/);
    }
  }
  assert.equal(existsSync(join(out, 'ckb')), false);
  const partners = readFileSync(join(out, 'en/partners.html'), 'utf8');
  assert.match(partners, /id="partner-terms"/);
  assert.match(partners, /id="partner-risk"/);
  assert.match(partners, /Winners may be announced publicly with a partially masked name and country/);
  assert.match(partners, /href="mailto:partners@wegolden.com"/);
  assert.match(readFileSync(join(out, 'ar/partners.html'), 'utf8'), /عدم إدراجهم/);
  assert.match(readFileSync(join(out, 'fa/partners.html'), 'utf8'), /از فهرست خارج شوند/);
  const catalogue = readFileSync(join(ROOT, 'public/brochure/partner-catalogue-en.html'), 'utf8');
  assert.match(catalogue, /Winners may be announced publicly with a partially masked name and country/);
  assert.match(readFileSync(join(ROOT, 'public/brochure/partner-catalogue-ar.html'), 'utf8'), /عدم إدراجهم/);
  assert.match(readFileSync(join(ROOT, 'public/brochure/partner-catalogue-fa.html'), 'utf8'), /از فهرست خارج شوند/);
  rmSync(out, { recursive: true, force: true });
});

test('drafts build shows the top 5 for each edition: EN and AR are MENA, FA is Iran', async () => {
  const out = tempRoot();
  await build({ out, drafts: true, root: ROOT });
  assert.equal(existsSync(join(out, 'ckb')), false);

  const enPartners = readFileSync(join(out, 'en/partners.html'), 'utf8');
  const enBlock = winnersSection(enPartners);
  assert.match(enPartners, /id="latest-winners"/);
  assert.match(enBlock, /Latest winners/);
  assert.match(enBlock, /Example/);
  assert.match(enBlock, /Exa\*\*\*e A\./);
  assert.match(enBlock, /Office support partner - /);
  assert.match(enBlock, /Damascus/);
  assert.match(enBlock, /Event sponsored - /);
  assert.match(enBlock, /120 guests/);
  assert.match(enBlock, /Syria/);
  assert.doesNotMatch(enBlock, /Iran/);
  assert.match(enBlock, /name="winners-program"/);
  assert.doesNotMatch(enBlock, /name="winners-month"/);
  assert.match(enPartners, /href="#partner-terms"/);
  assert.match(enPartners, /href="#partner-risk"/);
  assert.equal(winnerCards(enBlock).length, 5);
  for (const hidden of ['Nor***n', 'Par***a', 'Nad***a', 'Kim***a', 'Hid***n', 'Oma***r', 'Far***h', 'Ira***n', 'Ada***m']) {
    assert.equal(enBlock.includes(hidden), false, hidden);
  }
  const office = enBlock.split('<article class="card winner-card" data-program="office-support"')[1].split('</article>')[0];
  assert.doesNotMatch(office, /\$/);
  const event = enBlock.split('<article class="card winner-card" data-program="event-sponsorship"')[1].split('</article>')[0];
  assert.doesNotMatch(event, /\$/);
  assert.equal(winnerCards(winnersSection(readFileSync(join(out, 'en/promotions.html'), 'utf8'))).length, 5);

  const arPromo = readFileSync(join(out, 'ar/promotions.html'), 'utf8');
  const arBlock = winnersSection(arPromo);
  assert.match(arPromo, /dir="rtl"/);
  assert.match(arBlock, /أحدث الفائزين/);
  assert.match(arBlock, /<bdi dir="ltr">Exa\*\*\*e A\.<\/bdi>/);
  assert.doesNotMatch(arBlock, /إيران/);
  assert.match(arBlock, /سوريا/);
  assert.match(arBlock, /شريك دعم المكتب - /);
  assert.match(arPromo, /href="partners.html#partner-terms"/);
  assert.equal(winnerCards(arBlock).length, 5);
  assert.equal(winnerCards(winnersSection(readFileSync(join(out, 'ar/partners.html'), 'utf8'))).length, 5);

  const faPartners = readFileSync(join(out, 'fa/partners.html'), 'utf8');
  const faBlock = winnersSection(faPartners);
  assert.match(faPartners, /dir="rtl"/);
  assert.match(faBlock, /تازه‌ترین برندگان/);
  assert.match(faBlock, /ایران/);
  assert.match(faBlock, /Nor\*\*\*n D\./);
  assert.doesNotMatch(faBlock, /سوریه/);
  assert.doesNotMatch(faBlock, /مصر/);
  assert.doesNotMatch(faBlock, /همکار حمایت از دفتر - /);
  assert.doesNotMatch(faBlock, /Damascus/);
  assert.equal(winnerCards(faBlock).length, 5);
  for (const hidden of ['Kim***a', 'Dar***a', 'Ira***n', 'Exa***e']) {
    assert.equal(faBlock.includes(hidden), false, hidden);
  }
  assert.equal(winnerCards(winnersSection(readFileSync(join(out, 'fa/promotions.html'), 'utf8'))).length, 5);
  rmSync(out, { recursive: true, force: true });
});

test('a region filter that matches nobody hides the block on that edition', async () => {
  const menaDir = tempRoot();
  writeMonth(menaDir, '2026-11', {
    winners: [winner({ name_masked: 'Aaa***a Z.', country: 'EG' }), winner({ name_masked: 'Bbb***b Y.', country: 'SA' })],
  });
  const menaOut = tempRoot();
  await build({ out: menaOut, root: ROOT, winnerRoots: [menaDir] });
  assert.match(readFileSync(join(menaOut, 'en/partners.html'), 'utf8'), /id="latest-winners"/);
  assert.match(readFileSync(join(menaOut, 'ar/promotions.html'), 'utf8'), /id="latest-winners"/);
  assert.doesNotMatch(readFileSync(join(menaOut, 'fa/partners.html'), 'utf8'), /id="latest-winners"/);
  assert.doesNotMatch(readFileSync(join(menaOut, 'fa/promotions.html'), 'utf8'), /id="latest-winners"/);

  const iranDir = tempRoot();
  writeMonth(iranDir, '2026-11', { winners: [winner({ name_masked: 'Ccc***c X.', country: 'IR' })] });
  const iranOut = tempRoot();
  await build({ out: iranOut, root: ROOT, winnerRoots: [iranDir] });
  assert.doesNotMatch(readFileSync(join(iranOut, 'en/partners.html'), 'utf8'), /id="latest-winners"/);
  assert.doesNotMatch(readFileSync(join(iranOut, 'ar/partners.html'), 'utf8'), /id="latest-winners"/);
  assert.match(readFileSync(join(iranOut, 'fa/promotions.html'), 'utf8'), /id="latest-winners"/);
  assert.match(winnersSection(readFileSync(join(iranOut, 'fa/partners.html'), 'utf8')), /ایران/);

  rmSync(menaDir, { recursive: true, force: true });
  rmSync(menaOut, { recursive: true, force: true });
  rmSync(iranDir, { recursive: true, force: true });
  rmSync(iranOut, { recursive: true, force: true });
});
