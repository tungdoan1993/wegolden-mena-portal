import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from '../build.js';
import { MASKED_NAME, WinnersBuildError, loadWinners, sensitiveKind } from '../src/winners/load.js';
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

test('latest approved month comes first and the list stops at 8 public cards', () => {
  const { cards, skipped } = loadWinners({ roots: [FIXTURE], root: ROOT, drafts: true });
  assert.equal(skipped.length, 0);
  assert.equal(cards.length, 8);
  assert.deepEqual(
    cards.map((card) => card.name_masked),
    ['Exa***e A.', 'Sam***h B.', 'Lea***a C.', 'Nor***n D.', 'Yas***n E.', 'Kar***m F.', 'Ada***m H.', 'Rit***a I.'],
  );
  assert.equal(cards[0].month, '2026-11');
  assert.equal(cards[6].month, '2026-10');
  assert.equal(cards.find((card) => card.country === 'IR').country, 'IR');
  assert.equal(cards.find((card) => card.country === 'SY').program, 'office-support');
  assert.equal(cards.find((card) => card.program === 'office-support').amount_usd, null);
  assert.equal(cards.find((card) => card.program === 'event-sponsorship').amount_usd, null);
  assert.equal(cards.some((card) => card.name_masked === 'Hid***n G.'), false);

  const preview = loadWinners({ roots: [FIXTURE], root: ROOT, drafts: false });
  assert.equal(preview.cards.length, 0);
  assert.match(preview.skipped.map((item) => item.reason).join(' '), /example/);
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

test('drafts build shows example winners on partners and promotions in EN, AR, and FA', async () => {
  const out = tempRoot();
  await build({ out, drafts: true, root: ROOT });
  const enPartners = readFileSync(join(out, 'en/partners.html'), 'utf8');
  assert.match(enPartners, /id="latest-winners"/);
  assert.match(enPartners, /Latest winners/);
  assert.match(enPartners, /Example/);
  assert.match(enPartners, /Exa\*\*\*e A\./);
  assert.match(enPartners, /Office support partner - /);
  assert.match(enPartners, /Damascus/);
  assert.match(enPartners, /Event sponsored - /);
  assert.match(enPartners, /120 guests/);
  assert.match(enPartners, /Iran/);
  assert.match(enPartners, /Syria/);
  assert.match(enPartners, /name="winners-program"/);
  assert.match(enPartners, /name="winners-month"/);
  assert.match(enPartners, /href="#partner-terms"/);
  assert.match(enPartners, /href="#partner-risk"/);
  assert.doesNotMatch(enPartners, /Hid\*\*\*n/);
  assert.doesNotMatch(enPartners, /Oma\*\*\*r/);
  assert.doesNotMatch(enPartners, /Far\*\*\*h/);
  const office = enPartners.split('<article class="card winner-card" data-program="office-support"')[1].split('</article>')[0];
  assert.doesNotMatch(office, /\$/);
  const event = enPartners.split('<article class="card winner-card" data-program="event-sponsorship"')[1].split('</article>')[0];
  assert.doesNotMatch(event, /\$/);

  const arPromo = readFileSync(join(out, 'ar/promotions.html'), 'utf8');
  assert.match(arPromo, /dir="rtl"/);
  assert.match(arPromo, /أحدث الفائزين/);
  assert.match(arPromo, /<bdi dir="ltr">Exa\*\*\*e A\.<\/bdi>/);
  assert.match(arPromo, /إيران/);
  assert.match(arPromo, /سوريا/);
  assert.match(arPromo, /شريك دعم المكتب - /);
  assert.match(arPromo, /href="partners.html#partner-terms"/);

  const faPartners = readFileSync(join(out, 'fa/partners.html'), 'utf8');
  assert.match(faPartners, /dir="rtl"/);
  assert.match(faPartners, /تازه‌ترین برندگان/);
  assert.match(faPartners, /ایران/);
  assert.match(faPartners, /سوریه/);
  assert.match(faPartners, /همکار حمایت از دفتر - /);
  rmSync(out, { recursive: true, force: true });
});
