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
    assert.match(html, /href="promotions\.html"/);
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
