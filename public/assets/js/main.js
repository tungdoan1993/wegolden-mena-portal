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

  // Remember language choice (used by the root redirect)
  document.querySelectorAll('[data-lang]').forEach((link) => {
    link.addEventListener('click', () => {
      try { localStorage.setItem('wg-lang', link.dataset.lang); } catch (e) { /* storage unavailable */ }
    });
  });

  // Lead form
  document.querySelectorAll('[data-lead-form]').forEach((form) => {
    const status = form.querySelector('.form-status');
    const setStatus = (type) => {
      status.textContent = status.dataset[type];
      status.className = `form-status is-${type}`;
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      let valid = true;
      form.querySelectorAll('[required]').forEach((input) => {
        const ok = input.type === 'checkbox' ? input.checked : input.checkValidity();
        input.closest('.field, .check').classList.toggle('is-invalid', !ok);
        valid = valid && ok;
      });
      if (!valid) return;

      const data = Object.fromEntries(new FormData(form));
      const endpoint = form.dataset.endpoint;
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;

      try {
        if (endpoint) {
          // HubSpot Forms API shape — adjust field names to match the HubSpot form.
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fields: Object.entries(data).map(([name, value]) => ({ name, value })),
              context: { pageUri: location.href, pageName: document.title },
            }),
          });
          if (!res.ok) throw new Error(res.status);
        } else {
          console.info('[WeGolden] Demo mode — lead not sent. Set leadFormEndpoint in src/config.js.', data);
        }
        setStatus('success');
        form.reset();
      } catch (err) {
        setStatus('error');
      } finally {
        button.disabled = false;
      }
    });
  });
})();
