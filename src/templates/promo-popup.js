import { offerHref } from '../promotions/offers.js';
import { escapeAttr, escapeHtml } from '../seo.js';
import { isPromoPopupActive, isPromoPopupPage, promoPopup } from '../promo-popup.js';

const LTR_TOKENS = [
  'my.wegolden.com',
  'MT5-Standard',
  'MT5-ECN',
  'USD 10,000',
  'Master Trader',
  '200 USDT',
  'USDT',
  '1%',
];

function escapeReg(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Escape copy, then isolate Latin product names so RTL lines keep them in order. */
export function formatPromoText(value, extraTokens = []) {
  const html = escapeHtml(value);
  const tokens = [...extraTokens].sort((a, b) => b.length - a.length).concat(LTR_TOKENS);
  const pattern = new RegExp(`${tokens.map(escapeReg).join('|')}|\\bIB\\b`, 'g');
  return html.replace(pattern, (token) => `<bdi dir="ltr">${token}</bdi>`);
}

function assertCopy(copy, lang) {
  const required = ['title', 'body', 'cta', 'terms', 'close'];
  for (const key of required) {
    if (typeof copy?.[key] !== 'string' || !copy[key].trim()) {
      throw new Error(`promoPopup.${key} missing for ${lang}`);
    }
  }
  if (!Array.isArray(copy.bullets) || !copy.bullets.length || copy.bullets.some((item) => typeof item !== 'string' || !item.trim())) {
    throw new Error(`promoPopup.bullets missing for ${lang}`);
  }
}

/**
 * Popup shell for public pages inside the Dubai window.
 * Empty string on Partner Area, 404, when disabled, or outside the dates.
 * The client script is a separate same-origin file (portal CSP has no unsafe-inline scripts).
 */
export function renderPromoPopup(ctx, promo = promoPopup) {
  if (!isPromoPopupPage(ctx.page)) return '';
  if (!isPromoPopupActive(promo, ctx.now ?? new Date())) return '';
  const copy = ctx.t.promoPopup;
  assertCopy(copy, ctx.lang);
  const risk = ctx.t.footer?.risk;
  if (typeof risk !== 'string' || !risk.trim()) throw new Error(`footer.risk missing for ${ctx.lang}`);
  const dir = ctx.t.meta?.dir === 'rtl' ? 'rtl' : 'ltr';
  const points = copy.bullets.map((item) => `<li>${formatPromoText(item)}</li>`).join('');
  return `
  <div class="promo-popup" data-promo-popup hidden data-promo-id="${escapeAttr(promo.id)}" data-promo-start="${escapeAttr(promo.start)}" data-promo-end="${escapeAttr(promo.end)}" data-promo-tz="${escapeAttr(promo.timeZone)}">
    <div class="promo-popup__dialog" role="dialog" aria-modal="true" aria-labelledby="promo-popup-title" tabindex="-1" dir="${dir}">
      <div class="promo-popup__head">
        <h2 class="promo-popup__title" id="promo-popup-title">${formatPromoText(copy.title)}</h2>
        <button type="button" class="promo-popup__close" data-promo-close aria-label="${escapeAttr(copy.close)}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </div>
      <p class="promo-popup__body">${formatPromoText(copy.body)}</p>
      <ul class="note-list promo-popup__points">${points}</ul>
      <a class="btn btn-primary promo-popup__cta" data-promo-cta href="${escapeAttr(promo.ctaUrl)}" target="_blank" rel="noopener">${formatPromoText(copy.cta)}</a>
      <p class="promo-popup__terms"><a href="${escapeAttr(offerHref(ctx, 'usdt-cash-rebate'))}">${formatPromoText(copy.terms)}</a></p>
      <p class="promo-popup__risk">${escapeHtml(risk)}</p>
    </div>
  </div>`;
}
