/* Promo popup. Same-origin, no inline handlers (script-src is 'self' only).
   Dates match src/promo-popup.js: inclusive calendar days in data-promo-tz. */
(() => {
  'use strict';

  const root = document.querySelector('[data-promo-popup]');
  if (!root) return;
  const dialog = root.querySelector('[role="dialog"]');
  const closeBtn = root.querySelector('[data-promo-close]');
  const cta = root.querySelector('[data-promo-cta]');
  if (!dialog || !closeBtn) return;

  const id = root.getAttribute('data-promo-id') || '';
  const start = root.getAttribute('data-promo-start') || '';
  const end = root.getAttribute('data-promo-end') || '';
  const timeZone = root.getAttribute('data-promo-tz') || 'Asia/Dubai';
  const dismissKey = `wg-promo-dismissed:${id}`;
  const ctaKey = `wg-promo-cta:${id}`;
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  const DELAY_MS = 2500;

  const path = location.pathname;
  if (
    document.body.classList.contains('page-partner-area') ||
    /\/partner-area(?:\.html)?$/.test(path) ||
    /\/partner\//.test(path) ||
    /\/404(?:\.html)?$/.test(path)
  ) {
    root.remove();
    return;
  }

  function read(store, key) {
    try { return store.getItem(key) === '1'; } catch (e) { return false; }
  }

  function write(store, key) {
    try { store.setItem(key, '1'); } catch (e) { /* storage unavailable */ }
  }

  function calendarDate(zone) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const pick = (type) => parts.find((part) => part.type === type).value;
    return `${pick('year')}-${pick('month')}-${pick('day')}`;
  }

  function inWindow() {
    if (!id || !DATE.test(start) || !DATE.test(end)) return false;
    let today;
    try { today = calendarDate(timeZone); } catch (e) { return false; }
    return today >= start && today <= end;
  }

  if (!inWindow() || read(localStorage, dismissKey) || read(sessionStorage, ctaKey)) {
    root.remove();
    return;
  }

  let open = false;
  let previouslyFocused = null;
  let timer = 0;

  function setPageInert(value) {
    for (const child of document.body.children) {
      if (child === root || child.tagName === 'SCRIPT') continue;
      child.inert = value;
    }
  }

  function focusable() {
    return [...dialog.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((el) => !el.hasAttribute('hidden'));
  }

  function show() {
    if (open) return;
    if (!inWindow() || read(localStorage, dismissKey) || read(sessionStorage, ctaKey)) {
      root.remove();
      return;
    }
    open = true;
    previouslyFocused = document.activeElement;
    root.hidden = false;
    setPageInert(true);
    window.removeEventListener('scroll', onScroll);
    window.clearTimeout(timer);
    requestAnimationFrame(() => {
      if (open) dialog.focus({ preventScroll: true, focusVisible: false });
    });
  }

  function restoreFocus() {
    const back = previouslyFocused;
    previouslyFocused = null;
    const usable = back
      && back.isConnected
      && !root.contains(back)
      && back !== document.body
      && back !== document.documentElement
      && typeof back.focus === 'function';
    if (usable) {
      back.focus({ preventScroll: true });
      return;
    }
    const current = document.activeElement;
    if (current && root.contains(current)) current.blur();
  }

  function hide(remember) {
    if (!open) return;
    open = false;
    root.hidden = true;
    setPageInert(false);
    if (remember) write(localStorage, dismissKey);
    restoreFocus();
  }

  function onScroll() {
    if ((window.scrollY || document.documentElement.scrollTop) > 0) show();
  }

  closeBtn.addEventListener('click', () => hide(true));
  root.addEventListener('click', (event) => {
    if (event.target === root) hide(true);
  });
  root.addEventListener('wheel', (event) => {
    if (open && !dialog.contains(event.target)) event.preventDefault();
  }, { passive: false });
  root.addEventListener('touchmove', (event) => {
    if (open && !dialog.contains(event.target)) event.preventDefault();
  }, { passive: false });

  document.addEventListener('keydown', (event) => {
    if (!open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      hide(true);
      return;
    }
    if (event.key !== 'Tab') return;
    const items = focusable();
    if (!items.length) {
      event.preventDefault();
      dialog.focus({ preventScroll: true });
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || active === dialog || !dialog.contains(active)) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      }
    } else if (active === last) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  });

  if (cta) {
    cta.addEventListener('click', () => {
      write(sessionStorage, ctaKey);
      hide(false);
    });
  }

  timer = window.setTimeout(show, DELAY_MS);
  window.addEventListener('scroll', onScroll, { passive: true });
})();
