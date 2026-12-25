/* WeGolden MENA portal — progressive enhancement only. Pages work without JS. */
(() => {
  'use strict';

  document.documentElement.classList.add('js-ready');

  // Sticky header shadow
  const header = document.querySelector('[data-header]');
  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // Mobile navigation
  const toggle = document.querySelector('[data-nav-toggle]');
  const nav = document.querySelector('[data-nav]');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }

  const OPEN_MS = 80;
  const CLOSE_MS = 300;
  document.querySelectorAll('[data-nav-drop]').forEach((item) => {
    const btn = item.querySelector('[data-nav-drop-btn]');
    const label = item.querySelector('.nav-drop__link');
    if (!btn) return;
    btn.removeAttribute('hidden');
    const triggers = [label, btn].filter(Boolean);
    let openTimer = 0;
    let closeTimer = 0;
    let pinned = false;
    const setOpen = (open) => {
      item.classList.toggle('is-open', open);
      triggers.forEach((el) => el.setAttribute('aria-expanded', String(open)));
    };
    const clearTimers = () => {
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      openTimer = 0;
      closeTimer = 0;
    };
    item.addEventListener('pointerenter', () => {
      clearTimeout(closeTimer);
      closeTimer = 0;
      if (pinned || item.classList.contains('is-open')) return;
      clearTimeout(openTimer);
      openTimer = setTimeout(() => {
        openTimer = 0;
        setOpen(true);
      }, OPEN_MS);
    });
    item.addEventListener('pointerleave', () => {
      clearTimeout(openTimer);
      openTimer = 0;
      if (pinned) return;
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => {
        closeTimer = 0;
        setOpen(false);
      }, CLOSE_MS);
    });
    const onToggle = (event) => {
      event.preventDefault();
      event.stopPropagation();
      clearTimers();
      if (!pinned) {
        pinned = true;
        setOpen(true);
        return;
      }
      pinned = false;
      setOpen(false);
    };
    triggers.forEach((el) => el.addEventListener('click', onToggle));
    document.addEventListener('click', (event) => {
      if (item.contains(event.target)) return;
      pinned = false;
      clearTimers();
      setOpen(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !item.classList.contains('is-open')) return;
      pinned = false;
      clearTimers();
      setOpen(false);
      btn.focus();
    });
  });

  // Regional Telegram menu (only rendered when a CS bot URL is filled in config).
  const telegramMenu = document.querySelector('[data-telegram-menu]');
  if (telegramMenu) {
    const closeMenu = () => { telegramMenu.open = false; };
    document.addEventListener('click', (event) => {
      if (!telegramMenu.open || telegramMenu.contains(event.target)) return;
      closeMenu();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !telegramMenu.open) return;
      closeMenu();
      telegramMenu.querySelector('summary')?.focus();
    });
  }

  // Remember language choice (used by the root redirect)
  document.querySelectorAll('[data-lang]').forEach((link) => {
    link.addEventListener('click', () => {
      try { localStorage.setItem('wg-lang', link.dataset.lang); } catch (e) { /* storage unavailable */ }
    });
  });

  // LinkedIn intro video: HTML is a link to the post. JS upgrades it to a button
  // and loads the embed only after the visitor activates the facade.
  document.querySelectorAll('a[data-linkedin-facade]').forEach((facade) => {
    const src = facade.getAttribute('data-embed-src');
    const title = facade.getAttribute('data-embed-title');
    if (!src || !title) return;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = facade.className;
    button.setAttribute('data-linkedin-facade', '');
    button.setAttribute('data-embed-src', src);
    button.setAttribute('data-embed-title', title);
    while (facade.firstChild) button.appendChild(facade.firstChild);
    facade.replaceWith(button);

    button.addEventListener('click', () => {
      const iframe = document.createElement('iframe');
      iframe.className = 'video-embed--linkedin';
      iframe.src = src;
      iframe.title = title;
      iframe.setAttribute('allowfullscreen', '');
      button.replaceWith(iframe);
      iframe.focus();
    });
  });

})();
