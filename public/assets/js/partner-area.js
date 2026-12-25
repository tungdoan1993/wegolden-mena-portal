/* Partner Area: decrypts the detailed IB scheme in the browser after login (AES-GCM + PBKDF2). */
import {
  buildPartnerAreaPayload,
  partnerAreaLoginMessage,
  partnerAreaRequestMessage,
  readHutk,
  submitLead,
} from './lead-form.js';

(() => {
  'use strict';
  const gate = document.querySelector('[data-partner-gate]');
  const form = document.querySelector('[data-partner-login]');
  const requestForm = document.querySelector('[data-partner-request]');
  const content = document.querySelector('[data-partner-content]');
  const output = document.querySelector('[data-partner-output]');
  const status = form && form.querySelector('.form-status');
  const raw = document.getElementById('ib-payload');
  if (!gate || !form || !raw || !window.crypto || !crypto.subtle) return;

  let payload;
  try { payload = JSON.parse(raw.textContent); } catch (e) { return; }

  const SESSION_KEY = 'wg-partner-key';
  const IDENTITY_KEY = 'wg-partner-identity';
  const lang = form.dataset.lang || gate.dataset.lang || 'en';
  const endpoint = (gate.dataset.endpoint || '').trim();
  const enc = new TextEncoder();
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const tabs = [...gate.querySelectorAll('[role="tab"]')];

  const deriveKey = async (id, password) => {
    const material = await crypto.subtle.importKey('raw', enc.encode(`${id.trim().toLowerCase()}\n${password}`), 'PBKDF2', false, ['deriveKey']);
    const { name, hash, iterations, salt } = payload.kdf;
    return crypto.subtle.deriveKey(
      { name, hash, iterations, salt: unb64(salt) }, material,
      { name: 'AES-GCM', length: 256 }, true, ['decrypt'],
    );
  };

  const decrypt = async (key) => {
    const part = payload.langs[lang] || payload.langs.en;
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(part.iv) }, key, unb64(part.ct));
    return new TextDecoder().decode(plain);
  };

  const readIdentity = () => {
    try {
      const saved = sessionStorage.getItem(IDENTITY_KEY);
      if (!saved) return null;
      const parsed = JSON.parse(saved);
      if (!parsed || !parsed.name || !parsed.email || !parsed.partnerId) return null;
      return parsed;
    } catch (e) {
      return null;
    }
  };

  const saveIdentity = (identity) => {
    try { sessionStorage.setItem(IDENTITY_KEY, JSON.stringify(identity)); } catch (e) { /* storage unavailable */ }
  };

  const clearSession = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(IDENTITY_KEY);
    } catch (e) { /* ignore */ }
  };

  const fillWatermark = (identity) => {
    const mark = document.querySelector('[data-partner-watermark]');
    if (!mark) return;
    mark.replaceChildren();
    if (!identity) return;
    const text = `${identity.name} · ${identity.email} · ${identity.partnerId}`;
    for (let i = 0; i < 10; i += 1) {
      const span = document.createElement('span');
      span.textContent = text;
      mark.append(span);
    }
  };

  const renderIdentity = (identity) => {
    const nameEl = document.querySelector('[data-partner-name]');
    const emailEl = document.querySelector('[data-partner-email]');
    const idEl = document.querySelector('[data-partner-id]');
    if (nameEl) nameEl.textContent = identity?.name || '';
    if (emailEl) emailEl.textContent = identity?.email || '';
    if (idEl) idEl.textContent = identity?.partnerId || '';
    fillWatermark(identity);
  };

  const show = (html, identity) => {
    output.innerHTML = html;
    gate.hidden = true;
    content.hidden = false;
    renderIdentity(identity);
  };

  const hideContent = () => {
    output.innerHTML = '';
    content.hidden = true;
    gate.hidden = false;
    renderIdentity(null);
    if (status) status.textContent = '';
  };

  const fieldOk = (input) => {
    if (!input) return false;
    if (input.type === 'checkbox') return input.checked;
    return Boolean(String(input.value || '').trim()) && input.checkValidity();
  };

  const validateForm = (target) => {
    let valid = true;
    let firstInvalid = null;
    target.querySelectorAll('[required]').forEach((input) => {
      const ok = fieldOk(input);
      input.closest('.field, .check')?.classList.toggle('is-invalid', !ok);
      input.setAttribute('aria-invalid', String(!ok));
      if (!ok && !firstInvalid) firstInvalid = input;
      valid = valid && ok;
    });
    if (firstInvalid) firstInvalid.focus();
    return valid;
  };

  const setStatus = (el, type, text) => {
    if (!el) return;
    el.className = type ? `form-status is-${type}` : 'form-status';
    el.textContent = text || '';
  };

  const selectTab = (next) => {
    tabs.forEach((tab) => {
      const selected = tab === next;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      const panel = document.getElementById(tab.getAttribute('aria-controls'));
      if (panel) panel.hidden = !selected;
    });
    next.focus();
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', (event) => {
      const rtl = document.documentElement.dir === 'rtl';
      const last = tabs.length - 1;
      let target = index;
      if (event.key === 'Home') target = 0;
      else if (event.key === 'End') target = last;
      else if (event.key === 'ArrowRight') target = rtl ? index - 1 : index + 1;
      else if (event.key === 'ArrowLeft') target = rtl ? index + 1 : index - 1;
      else return;
      event.preventDefault();
      if (target > last) target = 0;
      if (target < 0) target = last;
      selectTab(tabs[target]);
    });
  });

  const postPartnerLead = async (fields) => {
    const payloadBody = buildPartnerAreaPayload({
      ...fields,
      pageUri: location.href,
      pageName: document.title,
      hutk: readHutk(document.cookie || ''),
    });
    return submitLead({ endpoint, payload: payloadBody, fetchImpl: fetch });
  };

  // Stay signed in for this browser session (works across the 3 languages).
  (async () => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      const identity = readIdentity();
      if (!saved || !identity) {
        if (saved && !identity) clearSession();
        return;
      }
      const key = await crypto.subtle.importKey('raw', unb64(saved), 'AES-GCM', false, ['decrypt']);
      show(await decrypt(key), identity);
    } catch (e) { clearSession(); }
  })();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!validateForm(form)) {
      setStatus(status, 'error', status.dataset.fields);
      return;
    }
    const id = form.elements.id.value;
    const password = form.elements.password.value;
    const identity = {
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      partnerId: id.trim(),
      verifiedAt: new Date().toISOString(),
    };
    const phone = form.elements.phone.value.trim();
    const country = form.elements.country.value.trim();
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    setStatus(status, '', status.dataset.loading);
    try {
      const key = await deriveKey(id, password);
      show(await decrypt(key), identity);
      saveIdentity(identity);
      try {
        const rawKey = await crypto.subtle.exportKey('raw', key);
        sessionStorage.setItem(SESSION_KEY, btoa(String.fromCharCode(...new Uint8Array(rawKey))));
      } catch (e) { /* storage unavailable — stays signed in until reload */ }
      form.reset();
      postPartnerLead({
        name: identity.name,
        email: identity.email,
        phone,
        country,
        message: partnerAreaLoginMessage({
          partnerId: identity.partnerId,
          language: lang,
          timestamp: identity.verifiedAt,
        }),
        consentText: form.querySelector('[data-consent-text]')?.textContent?.trim() || '',
      }).then((outcome) => {
        if (outcome !== 'success') console.warn('Partner Area verification could not be recorded.');
      }).catch(() => {
        console.warn('Partner Area verification could not be recorded.');
      });
    } catch (e) {
      setStatus(status, 'error', status.dataset.error);
    } finally {
      button.disabled = false;
    }
  });

  requestForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const requestStatus = requestForm.querySelector('.form-status');
    if (!validateForm(requestForm)) {
      setStatus(requestStatus, 'error', requestStatus.dataset.fields);
      return;
    }
    const button = requestForm.querySelector('[type="submit"]');
    if (button) button.disabled = true;
    setStatus(requestStatus, '', requestStatus.dataset.loading);
    try {
      const outcome = await postPartnerLead({
        name: requestForm.elements.name.value,
        email: requestForm.elements.email.value,
        phone: requestForm.elements.phone.value,
        country: requestForm.elements.country.value,
        message: partnerAreaRequestMessage({
          profile: requestForm.elements.profile.value,
          notes: requestForm.elements.notes.value,
          language: lang,
        }),
        consentText: requestForm.querySelector('[data-consent-text]')?.textContent?.trim() || '',
      });
      if (outcome === 'success') {
        setStatus(requestStatus, 'success', requestStatus.dataset.success);
        requestForm.reset();
      } else {
        setStatus(requestStatus, 'error', requestStatus.dataset.error);
      }
    } catch (e) {
      setStatus(requestStatus, 'error', requestStatus.dataset.error);
    } finally {
      if (button) button.disabled = false;
    }
  });

  document.querySelector('[data-partner-print]')?.addEventListener('click', () => window.print());

  document.querySelector('[data-partner-logout]')?.addEventListener('click', () => {
    clearSession();
    hideContent();
    if (tabs[0]) selectTab(tabs[0]);
  });
})();
