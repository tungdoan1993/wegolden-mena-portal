import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { config } from '../src/config.js';
import { contentSecurityPolicy } from '../src/seo.js';
import { leadForm } from '../src/templates/components.js';
import {
  buildLeadPayload,
  readHutk,
  resolveLeadEndpoint,
  splitName,
  submitLead,
} from '../public/assets/js/lead-form.js';

const root = dirname(fileURLToPath(import.meta.url));
const readJson = (lang) => JSON.parse(readFileSync(join(root, '..', 'src', 'i18n', `${lang}.json`), 'utf8'));

function ctxFor(lang, siteConfig) {
  const t = readJson(lang);
  return {
    lang,
    t,
    config: siteConfig,
    asset: (path) => `../assets/${path}`,
  };
}

const HUBSPOT_URL = 'https://api.hsforms.com/submissions/v3/integration/submit/244658139/ef6f5d9a-0e47-4f37-900f-0bb8dadd4f21';

test('configured HubSpot ids resolve to the v3 submit URL', () => {
  assert.equal(resolveLeadEndpoint(config), HUBSPOT_URL);
  assert.equal(resolveLeadEndpoint({
    hubspotForm: { portalId: '244658139', formGuid: 'ef6f5d9a-0e47-4f37-900f-0bb8dadd4f21' },
    leadFormEndpoint: 'https://example.test/legacy',
  }), HUBSPOT_URL);
});

test('leadFormEndpoint is used only when HubSpot ids are incomplete', () => {
  assert.equal(resolveLeadEndpoint({
    hubspotForm: { portalId: '244658139', formGuid: '' },
    leadFormEndpoint: 'https://example.test/legacy',
  }), 'https://example.test/legacy');
  assert.equal(resolveLeadEndpoint({
    hubspotForm: { portalId: '', formGuid: '' },
    leadFormEndpoint: '',
  }), '');
});

test('name splits on the first space and a single word leaves lastname empty', () => {
  assert.deepEqual(splitName('Ada Lovelace'), { firstname: 'Ada', lastname: 'Lovelace' });
  assert.deepEqual(splitName('Ada Lovelace King'), { firstname: 'Ada', lastname: 'Lovelace King' });
  assert.deepEqual(splitName('  Ada  '), { firstname: 'Ada', lastname: '' });
  assert.deepEqual(splitName('Ada  Lovelace'), { firstname: 'Ada', lastname: 'Lovelace' });
});

test('payload maps site fields onto the HubSpot form and keeps hutk optional', () => {
  const pageUri = 'https://wegoldenpartners.com/en/partners.html#partner-form';
  const payload = buildLeadPayload({
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    phone: '+971500000000',
    country: 'UAE',
    profile: 'A trader',
    language: 'en',
    message: 'Community of 200',
    pageUri,
    pageName: 'Partners',
    consentText: 'I agree to be contacted by WeGolden about partnership.',
    hutk: 'cookie-token',
  });

  assert.deepEqual(payload.fields.map((field) => field.name), [
    'firstname', 'lastname', 'email', 'phone', 'country', 'message',
  ]);
  assert.deepEqual(payload.fields.map((field) => field.value), [
    'Ada',
    'Lovelace',
    'ada@example.com',
    '+971500000000',
    'UAE',
    `Profile: A trader | Language: en | Page: ${pageUri}\n\nCommunity of 200`,
  ]);
  assert.equal(payload.context.hutk, 'cookie-token');
  assert.equal(payload.context.pageUri, pageUri);
  assert.equal(payload.context.pageName, 'Partners');
  assert.deepEqual(payload.legalConsentOptions, {
    consent: {
      consentToProcess: true,
      text: 'I agree to be contacted by WeGolden about partnership.',
    },
  });
  assert.equal(JSON.stringify(payload).includes('"consent"') && payload.fields.some((field) => field.name === 'consent'), false);
  assert.equal(payload.fields.some((field) => field.name === 'profile'), false);

  const oneWord = buildLeadPayload({ name: 'Ada', pageUri, pageName: 'Home', consentText: 'yes' });
  assert.equal(oneWord.fields.find((field) => field.name === 'lastname').value, '');
  assert.equal('hutk' in oneWord.context, false);

  const blankCookie = buildLeadPayload({ name: 'Ada', hutk: '   ', pageUri, pageName: 'Home', consentText: 'yes' });
  assert.equal('hutk' in blankCookie.context, false);
});

test('hutk is read only from a non-empty hubspotutk cookie', () => {
  assert.equal(readHutk(''), '');
  assert.equal(readHutk('other=1'), '');
  assert.equal(readHutk('hubspotutk='), '');
  assert.equal(readHutk('a=1; hubspotutk=abc%2B; b=2'), 'abc+');
});

test('submitLead never succeeds without a 2xx and does not call fetch when there is no endpoint', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    return { ok: true };
  };
  assert.equal(await submitLead({ endpoint: '', payload: {}, fetchImpl }), 'unavailable');
  assert.equal(calls, 0);
  assert.equal(await submitLead({ endpoint: '   ', payload: {}, fetchImpl }), 'unavailable');
  assert.equal(calls, 0);

  const seen = [];
  const recordingFetch = async (url, init) => {
    seen.push({ url, init });
    return { ok: seen.length === 1 };
  };
  assert.equal(await submitLead({
    endpoint: HUBSPOT_URL,
    payload: { fields: [] },
    fetchImpl: recordingFetch,
  }), 'success');
  assert.equal(await submitLead({
    endpoint: HUBSPOT_URL,
    payload: { fields: [] },
    fetchImpl: recordingFetch,
  }), 'error');
  assert.equal(seen[0].url, HUBSPOT_URL);
  assert.equal(seen[0].init.method, 'POST');
  assert.equal(seen[0].init.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(seen[0].init.body), { fields: [] });
});

test('live form renders a real submit and the offline form does not', () => {
  for (const lang of ['en', 'ar', 'fa']) {
    const live = leadForm(ctxFor(lang, config));
    assert.match(live, new RegExp(`data-endpoint="${HUBSPOT_URL}"`));
    assert.match(live, /type="submit"/);
    assert.match(live, /name="consent"/);
    assert.match(live, /data-consent-text/);
    assert.doesNotMatch(live, /lead-form--offline/);
    assert.doesNotMatch(live, /href="https:\/\/wegolden\.com\/ib\/"/);

    const offlineConfig = {
      ...config,
      hubspotForm: { portalId: '', formGuid: '' },
      leadFormEndpoint: '',
    };
    const offline = leadForm(ctxFor(lang, offlineConfig));
    const t = readJson(lang);
    assert.match(offline, /lead-form--offline/);
    assert.ok(offline.includes(`href="${config.links.becomeIb}" target="_blank" rel="noopener"`));
    assert.ok(offline.includes(t.form.becomeIb));
    assert.ok(offline.includes(t.form.unavailable));
    assert.ok(offline.includes(`href="${config.links.social[lang].telegram}" target="_blank" rel="noopener"`));
    assert.ok(offline.includes(`href="mailto:${config.contact.partners}" dir="ltr"`));
    assert.doesNotMatch(offline, /type="submit"/);
    assert.doesNotMatch(offline, /data-endpoint=/);
    assert.doesNotMatch(offline, /data-success=/);
  }
});

test('CSP allows the HubSpot forms API', () => {
  const csp = contentSecurityPolicy();
  assert.match(csp, /connect-src [^;]*https:\/\/api\.hsforms\.com/);
});

test('browser script does not report success when nothing was sent', () => {
  const source = readFileSync(join(root, '..', 'public', 'assets', 'js', 'lead-form.js'), 'utf8');
  assert.match(source, /if \(outcome === 'success'\)/);
  assert.match(source, /setStatus\(status, 'unavailable'\)/);
  assert.doesNotMatch(source, /Demo mode/);
  assert.doesNotMatch(source, /console\.info/);
});
