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

  // Promotions: trader / IB tabs below 900px. Without JS both sides stay stacked.
  const promoSwitch = document.querySelector('[data-promo-switch]');
  if (promoSwitch) {
    const tabs = [...promoSwitch.querySelectorAll('[role="tab"]')];
    const panels = [...promoSwitch.querySelectorAll('[role="tabpanel"]')];
    const narrow = window.matchMedia('(max-width: 899px)');
    let current = 0;
    const apply = () => {
      const compact = narrow.matches;
      promoSwitch.classList.toggle('is-ready', compact);
      const tablist = promoSwitch.querySelector('.promo-tabs');
      if (tablist) {
        if (compact) tablist.removeAttribute('hidden');
        else tablist.setAttribute('hidden', '');
      }
      tabs.forEach((tab, i) => {
        const on = i === current;
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = !compact || on ? 0 : -1;
      });
      panels.forEach((panel, i) => {
        panel.hidden = compact && i !== current;
      });
    };
    const move = (from, key) => {
      const rtl = getComputedStyle(promoSwitch).direction === 'rtl';
      if (key === 'Home') return 0;
      if (key === 'End') return tabs.length - 1;
      if (key !== 'ArrowRight' && key !== 'ArrowLeft') return null;
      const forward = key === (rtl ? 'ArrowLeft' : 'ArrowRight');
      return (from + (forward ? 1 : -1) + tabs.length) % tabs.length;
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => {
        current = i;
        apply();
      });
      tab.addEventListener('keydown', (event) => {
        const next = move(i, event.key);
        if (next == null) return;
        event.preventDefault();
        current = next;
        apply();
        tabs[next].focus();
      });
    });
    const fromHash = () => {
      const id = location.hash.replace(/^#/, '');
      if (!id) return null;
      const target = document.getElementById(id);
      const panel = target?.closest('[role="tabpanel"]');
      const index = panel ? panels.indexOf(panel) : -1;
      return index >= 0 ? index : null;
    };
    const hashed = fromHash();
    if (hashed != null) current = hashed;
    apply();
    narrow.addEventListener('change', apply);
    window.addEventListener('hashchange', () => {
      const next = fromHash();
      if (next == null) return;
      current = next;
      apply();
    });
  }

  const OPEN_MS = 80;
  const CLOSE_MS = 300;
  document.querySelectorAll('[data-nav-drop]').forEach((item) => {
    const btn = item.querySelector('[data-nav-drop-btn]');
    if (!btn) return;
    btn.removeAttribute('hidden');
    let openTimer = 0;
    let closeTimer = 0;
    let pinned = false;
    const setOpen = (open) => {
      item.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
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
    btn.addEventListener('click', (event) => {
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
    });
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
