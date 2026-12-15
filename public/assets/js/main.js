/* WeGolden MENA portal — progressive enhancement only. Pages work without JS. */
(() => {
  'use strict';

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
    apply();
    narrow.addEventListener('change', apply);
  }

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
