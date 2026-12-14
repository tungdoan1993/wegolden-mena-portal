/**
 * Site-wide cash-rebate popup.
 * Copy: src/i18n/*.json → promoPopup. Dates are inclusive Asia/Dubai calendar days.
 * The build omits the markup when this is off or outside the window.
 * public/assets/js/promo-popup.js checks the same dates in the browser so a
 * page built during the window hides itself after the end date, with no rebuild.
 */

export const promoPopup = {
  id: 'usdt-cash-rebate-2026-12',
  enabled: true,
  start: '2026-12-04',
  end: '2027-03-04',
  timeZone: 'Asia/Dubai',
  ctaUrl: 'https://my.wegolden.com',
};

/** Pages that must never render the popup. Partner Area is /{lang}/partner-area.html. */
const EXCLUDED_PAGES = new Set(['partner-area', '404', 'ib-weekly-cash-event', 'ib-weekly-cash-event-terms']);

export function calendarDate(now, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const pick = (type) => parts.find((part) => part.type === type).value;
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

export function isPromoPopupActive(promo, now = new Date()) {
  if (!promo || promo.enabled !== true) return false;
  const today = calendarDate(now, promo.timeZone || 'Asia/Dubai');
  if (promo.start && today < promo.start) return false;
  if (promo.end && today > promo.end) return false;
  return true;
}

export function isPromoPopupPage(page) {
  const name = String(page || '');
  if (!name || EXCLUDED_PAGES.has(name)) return false;
  if (name === 'partner-area' || name.startsWith('partner/') || name.includes('partner-area')) return false;
  return true;
}
