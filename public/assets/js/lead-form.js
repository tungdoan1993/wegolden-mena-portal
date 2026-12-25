/**
 * IB lead submit.
 * HubSpot field names: firstname, lastname, email, phone, country, message.
 * consent and profile are not fields — profile is folded into message,
 * consent is legalConsentOptions.
 * Tests must pass a fake fetchImpl. Do not POST to api.hsforms.com from here.
 */

const HUBSPOT_SUBMIT = 'https://api.hsforms.com/submissions/v3/integration/submit';

/** Full submit URL, or '' when the visitor should see the offline contacts instead. */
export function resolveLeadEndpoint(config = {}) {
  const hs = config.hubspotForm || {};
  const portalId = String(hs.portalId ?? '').trim();
  const formGuid = String(hs.formGuid ?? '').trim();
  if (portalId && formGuid) {
    return `${HUBSPOT_SUBMIT}/${encodeURIComponent(portalId)}/${encodeURIComponent(formGuid)}`;
  }
  return String(config.leadFormEndpoint ?? '').trim();
}

/** First whitespace-separated word is the given name; the remainder is the family name. */
export function splitName(fullName) {
  const trimmed = String(fullName ?? '').trim();
  const space = trimmed.indexOf(' ');
  if (space === -1) return { firstname: trimmed, lastname: '' };
  return {
    firstname: trimmed.slice(0, space),
    lastname: trimmed.slice(space + 1).trim(),
  };
}

/** hubspotutk cookie value, or '' when it is missing. An empty token must not be sent. */
export function readHutk(cookieString) {
  const match = String(cookieString ?? '').match(/(?:^|;\s*)hubspotutk=([^;]*)/);
  if (!match || !match[1]) return '';
  let value = match[1];
  try { value = decodeURIComponent(value); } catch { /* keep the raw cookie text */ }
  return value.trim();
}

export function buildLeadPayload({
  name = '',
  email = '',
  phone = '',
  country = '',
  profile = '',
  language = '',
  message = '',
  pageUri = '',
  pageName = '',
  consentText = '',
  hutk = '',
} = {}) {
  const { firstname, lastname } = splitName(name);
  const context = { pageUri, pageName };
  const token = String(hutk ?? '').trim();
  if (token) context.hutk = token;
  return {
    fields: [
      { name: 'firstname', value: firstname },
      { name: 'lastname', value: lastname },
      { name: 'email', value: String(email).trim() },
      { name: 'phone', value: String(phone).trim() },
      { name: 'country', value: String(country).trim() },
      { name: 'message', value: `Profile: ${profile} | Language: ${language} | Page: ${pageUri}\n\n${message}` },
    ],
    context,
    legalConsentOptions: {
      consent: {
        consentToProcess: true,
        text: consentText,
      },
    },
  };
}

/** HubSpot message for a successful Partner Area login. Never include the password. */
export function partnerAreaLoginMessage({ partnerId = '', language = '', timestamp = '' } = {}) {
  return `[Partner Area Login Verified] Partner ID: ${String(partnerId).trim()} | Lang: ${String(language).trim()} | Timestamp: ${String(timestamp).trim()}`;
}

/** HubSpot message for a Partner Area access request from an unverified AP. */
export function partnerAreaRequestMessage({ profile = '', notes = '', language = '' } = {}) {
  const noteText = String(notes ?? '').trim() || '—';
  return `[Partner Area Access Request] Profile: ${String(profile).trim()} | IB ID/Notes: ${noteText} | Lang: ${String(language).trim()}`;
}

/**
 * HubSpot Forms API v3 payload for Partner Area identity capture.
 * Same field names as the public IB form; the message is the tagged Partner Area text.
 */
export function buildPartnerAreaPayload({
  name = '',
  email = '',
  phone = '',
  country = '',
  message = '',
  pageUri = '',
  pageName = '',
  consentText = '',
  hutk = '',
} = {}) {
  const { firstname, lastname } = splitName(name);
  const context = { pageUri, pageName };
  const token = String(hutk ?? '').trim();
  if (token) context.hutk = token;
  return {
    fields: [
      { name: 'firstname', value: firstname },
      { name: 'lastname', value: lastname },
      { name: 'email', value: String(email).trim() },
      { name: 'phone', value: String(phone).trim() },
      { name: 'country', value: String(country).trim() },
      { name: 'message', value: String(message).trim() },
    ],
    context,
    legalConsentOptions: {
      consent: {
        consentToProcess: true,
        text: consentText,
      },
    },
  };
}

/**
 * @returns {'unavailable' | 'success' | 'error'}
 * Success is only a 2xx from fetchImpl. This function never calls the network itself.
 */
export async function submitLead({ endpoint, payload, fetchImpl }) {
  if (!String(endpoint ?? '').trim()) return 'unavailable';
  const res = await fetchImpl(String(endpoint).trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.ok ? 'success' : 'error';
}

function setStatus(status, type) {
  if (!status) return;
  status.textContent = status.dataset[type] || '';
  status.className = `form-status is-${type}`;
}

function formIsValid(form) {
  let valid = true;
  form.querySelectorAll('[required]').forEach((input) => {
    const ok = input.type === 'checkbox' ? input.checked : input.checkValidity();
    input.closest('.field, .check')?.classList.toggle('is-invalid', !ok);
    valid = valid && ok;
  });
  return valid;
}

export function bindLeadForms(doc) {
  if (!doc) return;
  doc.querySelectorAll('[data-lead-form]').forEach((form) => {
    if (form.dataset.leadBound === 'true') return;
    form.dataset.leadBound = 'true';
    const status = form.querySelector('.form-status');

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!formIsValid(form)) return;

      const endpoint = (form.dataset.endpoint || '').trim();
      if (!endpoint) {
        setStatus(status, 'unavailable');
        return;
      }

      const pageUri = doc.location?.href || '';
      const payload = buildLeadPayload({
        name: form.elements.name?.value || '',
        email: form.elements.email?.value || '',
        phone: form.elements.phone?.value || '',
        country: form.elements.country?.value || '',
        profile: form.elements.profile?.value || '',
        language: form.elements.language?.value || '',
        message: form.elements.message?.value || '',
        pageUri,
        pageName: doc.title || '',
        consentText: form.querySelector('[data-consent-text]')?.textContent?.trim() || '',
        hutk: readHutk(doc.cookie || ''),
      });

      const button = form.querySelector('[type="submit"]');
      if (button) button.disabled = true;
      try {
        const outcome = await submitLead({ endpoint, payload, fetchImpl: fetch });
        if (outcome === 'success') {
          setStatus(status, 'success');
          form.reset();
        } else {
          setStatus(status, 'error');
        }
      } catch {
        setStatus(status, 'error');
      } finally {
        if (button) button.disabled = false;
      }
    });
  });
}

if (typeof document !== 'undefined') bindLeadForms(document);
