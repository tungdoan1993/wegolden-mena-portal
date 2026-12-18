import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from '../build.js';
import { calendarDate, isPromoPopupActive, isPromoPopupPage, promoPopup } from '../src/promo-popup.js';
import { formatPromoText, renderPromoPopup } from '../src/templates/promo-popup.js';

const ROOT = join(import.meta.dirname, '..');
const DURING = new Date('2026-12-07T10:00:00+04:00');
const AFTER = new Date('2027-03-05T10:00:00+04:00');

function dictionary(lang) {
  return JSON.parse(readFileSync(join(ROOT, 'src/i18n', `${lang}.json`), 'utf8'));
}

function ctxFor(lang, page, now = DURING) {
  const t = dictionary(lang);
  return {
    t,
    lang,
    page,
    now,
    href: (p) => `${p}.html`,
    asset: (p) => `../assets/${p}`,
  };
}

test('Dubai window is inclusive of 4 Dec 2026 and 4 Mar 2027', () => {
  assert.equal(calendarDate(new Date('2026-12-03T19:59:59Z'), 'Asia/Dubai'), '2026-12-03');
  assert.equal(calendarDate(new Date('2026-12-03T20:00:00Z'), 'Asia/Dubai'), '2026-12-04');
  assert.equal(calendarDate(new Date('2027-03-04T19:59:59Z'), 'Asia/Dubai'), '2027-03-04');
  assert.equal(calendarDate(new Date('2027-03-04T20:00:00Z'), 'Asia/Dubai'), '2027-03-05');
  assert.equal(isPromoPopupActive(promoPopup, new Date('2026-12-03T19:59:59Z')), false);
  assert.equal(isPromoPopupActive(promoPopup, new Date('2026-12-03T20:00:00Z')), true);
  assert.equal(isPromoPopupActive(promoPopup, DURING), true);
  assert.equal(isPromoPopupActive(promoPopup, new Date('2027-03-04T19:59:59Z')), true);
  assert.equal(isPromoPopupActive(promoPopup, new Date('2027-03-04T20:00:00Z')), false);
  assert.equal(isPromoPopupActive({ ...promoPopup, enabled: false }, DURING), false);
  assert.equal(promoPopup.id, 'usdt-cash-rebate-2026-12');
  assert.equal(promoPopup.ctaUrl, 'https://my.wegolden.com');
  assert.equal(promoPopup.timeZone, 'Asia/Dubai');
});

test('popup is omitted on Partner Area and 404, and kept on public pages', () => {
  assert.equal(isPromoPopupPage('index'), true);
  assert.equal(isPromoPopupPage('partners'), true);
  assert.equal(isPromoPopupPage('promotions'), true);
  assert.equal(isPromoPopupPage('partner-area'), false);
  assert.equal(isPromoPopupPage('partner/scheme'), false);
  assert.equal(isPromoPopupPage('404'), false);
  assert.equal(renderPromoPopup(ctxFor('en', 'partner-area')), '');
  assert.equal(renderPromoPopup(ctxFor('en', '404')), '');
  assert.equal(renderPromoPopup(ctxFor('en', 'index'), { ...promoPopup, enabled: false }), '');
  assert.equal(renderPromoPopup(ctxFor('en', 'index', AFTER)), '');

  for (const lang of ['en', 'ar', 'fa']) {
    const html = renderPromoPopup(ctxFor(lang, 'partners'));
    const dir = lang === 'en' ? 'ltr' : 'rtl';
    assert.match(html, new RegExp(`dir="${dir}"`));
    assert.match(html, /role="dialog"/);
    assert.match(html, /aria-modal="true"/);
    assert.match(html, /aria-labelledby="promo-popup-title"/);
    assert.match(html, /data-promo-id="usdt-cash-rebate-2026-12"/);
    assert.match(html, /data-promo-start="2026-12-04"/);
    assert.match(html, /data-promo-end="2027-03-04"/);
    assert.match(html, /data-promo-tz="Asia\/Dubai"/);
    assert.match(html, /href="https:\/\/my\.wegolden\.com" target="_blank" rel="noopener"/);
    assert.match(html, /href="promotions\/usdt-cash-rebate\.html"/);
    assert.match(html, /MT5-ECN/);
    assert.match(html, /MT5-Standard/);
    assert.match(html, /200 USDT/);
    assert.match(html, /USD 10,000/);
    assert.match(html, />1%<\/bdi>/);
    assert.equal(html.includes('onclick='), false);
    assert.equal(html.includes(dictionary(lang).footer.risk), true);
    assert.equal((html.match(/<li>/g) || []).length, 7);
  }
  assert.match(renderPromoPopup(ctxFor('en', 'index')), /Cash Rebate on/);
  assert.match(renderPromoPopup(ctxFor('ar', 'index')), /استرداد نقدي بنسبة/);
  assert.match(renderPromoPopup(ctxFor('fa', 'index')), /بازگشت نقدی/);
});

test('popup copy matches the approved cash-rebate wording', () => {
  const en = dictionary('en');
  const ar = dictionary('ar');
  const fa = dictionary('fa');
  assert.equal(
    en.promoPopup.body,
    'Get a 1% cash rebate on your net USDT deposits, 4 Dec 2026 – 4 Mar 2027. Paid as withdrawable cash to your balance within 5 business days.',
  );
  assert.equal(
    ar.promoPopup.body,
    'احصل على استرداد نقدي بنسبة 1% على صافي إيداعات USDT، من 4 ديسمبر 2026 إلى 4 مارس 2027. يُضاف إلى رصيدك كمبلغ نقدي قابل للسحب خلال 5 أيام عمل.',
  );
  assert.equal(ar.promoPopup.bullets[5], 'يمكن الجمع بينه وبين بونص الإيداع');
  assert.equal(fa.promoPopup.bullets[3], '20 معامله بسته‌شده ظرف 30 روز، و هر معامله حداقل 120 ثانیه باز مانده باشد');
  assert.equal(fa.promoPopup.bullets[4], 'صندوق ماهانه به مبلغ USD 10,000، به ترتیب اولویت درخواست');
  assert.equal(ar.pages.promotions.bonusTitle, 'بونص 20% القابل للتداول');
  assert.equal(ar.pages.promotions.bonusTermsCta, 'شروط بونص 20% القابل للتداول');
  assert.equal(en.pages.promotions.bonusTermsCta, '20% Tradable Bonus terms');
  assert.equal(ar.promos.items.goldflash.body.includes('بونص نقدي'), true);
});

function sectionById(html, id) {
  const start = html.indexOf(`id="${id}"`);
  assert.notEqual(start, -1, id);
  const open = html.lastIndexOf('<section', start);
  const end = html.indexOf('</section>', start);
  return html.slice(open, end + '</section>'.length);
}

function visible(html) {
  return html.replace(/<[^>]+>/g, '');
}

test('promotions page states the USDT cash rebate terms in each language', async () => {
  const out = mkdtempSync(join(tmpdir(), 'wg-rebate-terms-'));
  try {
    await build({ out, root: ROOT, now: DURING });
    const enFile = readFileSync(join(out, 'en/promotions/usdt-cash-rebate.html'), 'utf8');
    const arPage = readFileSync(join(out, 'ar/promotions/usdt-cash-rebate.html'), 'utf8');
    const faPage = readFileSync(join(out, 'fa/promotions/usdt-cash-rebate.html'), 'utf8');
    const en = sectionById(enFile, 'usdt-cash-rebate');
    const ar = sectionById(arPage, 'usdt-cash-rebate');
    const fa = sectionById(faPage, 'usdt-cash-rebate');
    const enText = visible(enFile);
    const arText = visible(arPage);
    const faText = visible(faPage);
    const cta = /href="https:\/\/my\.wegolden\.com" target="_blank" rel="noopener"/;

    assert.match(enText, /1% Cash Rebate on USDT deposits/);
    assert.match(enText, /cash, not a bonus/);
    assert.match(enText, /5,000 USDT/);
    assert.match(enText, /USD 30/);
    assert.match(enText, /1:1000/);
    assert.match(enText, /before you deposit/);
    assert.match(enText, /120 seconds/);
    assert.match(enText, /reserved in order of deposit/);
    assert.match(enText, /without further conditions/);
    assert.match(enText, /20% Tradable Bonus/);
    assert.match(enText, /copy trading/);
    assert.match(en, cta);
    assert.match(enFile, /Trading forex and CFDs on margin carries a high level of risk/);

    assert.match(arPage, /<html lang="ar" dir="rtl">/);
    assert.match(arText, /استرداد نقدي بنسبة/);
    assert.match(arText, /وليس بونص/);
    assert.match(arText, /بونص 20%/);
    const arOffer = arPage.slice(arPage.indexOf('<main'), arPage.indexOf('section--promos'));
    assert.equal(visible(arOffer).includes('مكافأة'), false);
    assert.match(ar, cta);
    assert.match(arPage, /بونص 20%/);
    const arBonus = readFileSync(join(out, 'ar/promotions/bonus.html'), 'utf8');
    const arBonus100 = readFileSync(join(out, 'ar/promotions/bonus100.html'), 'utf8');
    assert.match(arBonus, /شروط بونص 20% القابل للتداول/);
    assert.match(arBonus100, /لا يمكن استخدامه لتغطية الخسائر أو الانخفاض/);
    assert.match(arBonus, /بونص 20% القابل للتداول/);
    const enBonus = readFileSync(join(out, 'en/promotions/bonus.html'), 'utf8');
    const enBonus100 = readFileSync(join(out, 'en/promotions/bonus100.html'), 'utf8');
    const enVisible = visible(enBonus + enBonus100);
    assert.match(enBonus, /href="https:\/\/wegolden\.com\/20-tradable-bonus\/"/);
    assert.match(enBonus100, /href="https:\/\/wegolden\.com\/bonus100\/" target="_blank" rel="noopener"/);
    assert.match(enVisible, /20% Tradable Bonus terms/);
    assert.match(enVisible, /100% Bonus terms/);
    assert.match(enVisible, /Eligibility varies by country\./);
    assert.match(arBonus100, /شروط بونص 100%/);
    assert.match(arBonus, /تختلف الأهلية حسب الدولة\./);
    assert.match(readFileSync(join(out, 'fa/promotions/bonus100.html'), 'utf8'), /شرایط بونوس ۱۰۰٪/);
    assert.match(readFileSync(join(out, 'fa/promotions/bonus.html'), 'utf8'), /شرایط واجد بودن بسته به کشور متفاوت است\./);
    assert.match(enVisible, /cannot be used to cover losses or drawdown/);
    assert.match(enVisible, /not free cash/);
    assert.match(enVisible, /not a cash gift/);
    assert.match(enVisible, /cancelled when your own funds reach zero/);
    assert.match(enVisible, /converted to withdrawable balance/);
    assert.match(enVisible, /20% Tradable Bonus/);
    assert.match(enVisible, /100% non-tradable margin bonus|Non-tradable margin bonus/);
    assert.doesNotMatch(enVisible, /20% non-tradable/i);
    assert.doesNotMatch(enVisible, /20% and 100% bonuses are non-tradable/i);
    assert.match(arPage, /تحذير من المخاطر/);

    assert.match(faPage, /<html lang="fa" dir="rtl">/);
    assert.match(faText, /بازگشت نقدی/);
    assert.match(faText, /نه بونوس/);
    assert.match(faText, /باز مانده باشند/);
    assert.match(faText, /به ترتیب واریز/);
    assert.match(fa, cta);
    assert.match(faPage, /هشدار ریسک/);

    for (const lang of ['en', 'ar', 'fa']) {
      const home = readFileSync(join(out, lang, 'index.html'), 'utf8');
      assert.match(home, /class="promo-popup__terms"><a href="promotions\/usdt-cash-rebate\.html"/);
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('Latin tokens stay isolated and markup is escaped', () => {
  assert.equal(formatPromoText('1% <b>'), '<bdi dir="ltr">1%</bdi> &lt;b&gt;');
  assert.match(formatPromoText('Accounts: MT5-ECN and IB.'), /<bdi dir="ltr">MT5-ECN<\/bdi>/);
  assert.match(formatPromoText('Accounts: MT5-ECN and IB.'), /<bdi dir="ltr">IB<\/bdi>/);
});

test('built site includes the popup on public pages only while the window is open', async () => {
  const during = mkdtempSync(join(tmpdir(), 'wg-promo-'));
  const after = mkdtempSync(join(tmpdir(), 'wg-promo-after-'));
  try {
    await build({ out: during, root: ROOT, now: DURING });
    await build({ out: after, root: ROOT, now: AFTER });
    for (const lang of ['en', 'ar', 'fa']) {
      const home = readFileSync(join(during, lang, 'index.html'), 'utf8');
      const partner = readFileSync(join(during, lang, 'partner-area.html'), 'utf8');
      const partners = readFileSync(join(during, lang, 'partners.html'), 'utf8');
      const guide = readFileSync(join(during, lang, 'guides.html'), 'utf8');
      const csp = home.match(/Content-Security-Policy" content="([^"]+)"/)[1];
      const scriptSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('script-src'));
      assert.match(home, /data-promo-id="usdt-cash-rebate-2026-12"/);
      assert.match(home, /assets\/js\/promo-popup\.js/);
      assert.match(scriptSrc, /^script-src 'self'/);
      assert.equal(scriptSrc.includes('unsafe-inline'), false);
      assert.match(partners, /data-promo-popup/);
      assert.match(guide, /data-promo-popup/);
      assert.doesNotMatch(partner, /data-promo-popup/);
      assert.doesNotMatch(partner, /promo-popup\.js/);
      const closed = readFileSync(join(after, lang, 'index.html'), 'utf8');
      assert.doesNotMatch(closed, /data-promo-popup/);
      assert.doesNotMatch(closed, /promo-popup\.js/);
    }
    const missing = readFileSync(join(during, '404.html'), 'utf8');
    const gate = readFileSync(join(during, 'index.html'), 'utf8');
    assert.doesNotMatch(missing, /data-promo-popup/);
    assert.doesNotMatch(gate, /data-promo-popup/);
    const css = readFileSync(join(during, 'assets/css/site.css'), 'utf8');
    assert.match(css, /\.promo-popup \{/);
    assert.match(css, /prefers-reduced-motion: reduce/);
  } finally {
    rmSync(during, { recursive: true, force: true });
    rmSync(after, { recursive: true, force: true });
  }
});
