import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from '../build.js';
import { config } from '../src/config.js';
import { escapeHtml } from '../src/seo.js';
import {
  buildPartnerAreaPayload,
  partnerAreaLoginMessage,
  partnerAreaRequestMessage,
  resolveLeadEndpoint,
  submitLead,
} from '../public/assets/js/lead-form.js';

const root = dirname(fileURLToPath(import.meta.url));
const readJson = (lang) => JSON.parse(readFileSync(join(root, '..', 'src', 'i18n', `${lang}.json`), 'utf8'));
const HUBSPOT_URL = resolveLeadEndpoint(config);

test('Partner Area login and access-request messages use the HubSpot tags', () => {
  const timestamp = '2026-12-25T07:35:00.000Z';
  assert.equal(
    partnerAreaLoginMessage({ partnerId: ' AP-100 ', language: 'en', timestamp }),
    `[Partner Area Login Verified] Partner ID: AP-100 | Lang: en | Timestamp: ${timestamp}`,
  );
  assert.equal(
    partnerAreaRequestMessage({
      profile: 'Introducing Broker (IB)',
      notes: 'IB-22',
      language: 'ar',
    }),
    '[Partner Area Access Request] Profile: Introducing Broker (IB) | IB ID/Notes: IB-22 | Lang: ar',
  );
  assert.equal(
    partnerAreaRequestMessage({ profile: 'Other', notes: '  ', language: 'fa' }),
    '[Partner Area Access Request] Profile: Other | IB ID/Notes: — | Lang: fa',
  );
});

test('Partner Area HubSpot payload maps AP fields and keeps the tagged message', () => {
  const pageUri = 'https://wegoldenpartners.com/en/partner-area.html';
  const message = partnerAreaLoginMessage({
    partnerId: 'AP-100',
    language: 'en',
    timestamp: '2026-12-25T07:35:00.000Z',
  });
  const payload = buildPartnerAreaPayload({
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    phone: '+971500000000',
    country: 'UAE',
    message,
    pageUri,
    pageName: 'Partner Area',
    consentText: 'By signing in, you agree that WeGolden may process these details.',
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
    message,
  ]);
  assert.equal(payload.fields.find((field) => field.name === 'message').value.includes('password'), false);
  assert.equal(payload.context.hutk, 'cookie-token');
  assert.equal(payload.context.pageUri, pageUri);
  assert.deepEqual(payload.legalConsentOptions.consent.consentToProcess, true);

  const request = buildPartnerAreaPayload({
    name: 'Ada',
    email: 'ada@example.com',
    phone: '+971500000000',
    country: 'UAE',
    message: partnerAreaRequestMessage({
      profile: 'Media / KOL',
      notes: '',
      language: 'en',
    }),
    pageUri,
    pageName: 'Partner Area',
    consentText: 'I agree',
  });
  assert.equal(
    request.fields.find((field) => field.name === 'message').value,
    '[Partner Area Access Request] Profile: Media / KOL | IB ID/Notes: — | Lang: en',
  );
  assert.equal('hutk' in request.context, false);
});

test('Partner Area submit helper never reports success without a 2xx', async () => {
  const fetchImpl = async () => ({ ok: false });
  assert.equal(await submitLead({
    endpoint: HUBSPOT_URL,
    payload: buildPartnerAreaPayload({ name: 'Ada', message: '[Partner Area Access Request]' }),
    fetchImpl,
  }), 'error');
});

test('Partner Area pages build in EN/AR/FA with both tabs, AP fields, noindex, RTL, and the risk warning', async () => {
  const out = mkdtempSync(join(tmpdir(), 'wg-partner-area-'));
  try {
    await build({ out, root: join(root, '..'), now: new Date('2026-12-15T12:00:00+04:00') });
    for (const lang of ['en', 'ar', 'fa']) {
      const html = readFileSync(join(out, lang, 'partner-area.html'), 'utf8');
      const t = readJson(lang);
      const p = t.pages.partnerArea;
      const dir = lang === 'en' ? 'ltr' : 'rtl';

      assert.match(html, new RegExp(`<html lang="${lang}" dir="${dir}">`));
      assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
      assert.ok(html.includes(escapeHtml(t.footer.risk)));
      assert.match(html, /role="tablist"/);
      assert.match(html, /role="tab"/);
      assert.match(html, /aria-selected="true"/);
      assert.match(html, /aria-controls="partner-panel-login"/);
      assert.match(html, /aria-controls="partner-panel-request"/);
      assert.match(html, /role="tabpanel"/);
      assert.ok(html.includes(escapeHtml(p.tabLogin)));
      assert.ok(html.includes(escapeHtml(p.tabRequest)));
      assert.match(html, /data-partner-login/);
      assert.match(html, /data-partner-request/);
      assert.match(html, /name="name"[^>]*required/);
      assert.match(html, /name="email"[^>]*type="email"[^>]*required/);
      assert.match(html, /name="phone"[^>]*type="tel"[^>]*required/);
      assert.match(html, /name="country"[^>]*required/);
      assert.match(html, /name="id"[^>]*required/);
      assert.match(html, /name="password"[^>]*type="password"[^>]*required/);
      assert.match(html, /name="profile"[^>]*required/);
      assert.match(html, /name="consent"[^>]*required/);
      for (const option of p.profileOptions) assert.ok(html.includes(escapeHtml(option)));
      assert.ok(html.includes(escapeHtml(p.requestSuccess)));
      assert.match(html, new RegExp(`data-endpoint="${HUBSPOT_URL}"`));
      assert.match(html, /id="ib-payload"/);
      assert.match(html, /data-partner-session/);
      assert.match(html, /data-partner-watermark/);
      assert.match(html, /partner-area\.js\?v=[0-9a-f]{8}/);
      assert.doesNotMatch(html, /section--promos/);
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('Partner Area browser script verifies credentials before HubSpot and never fakes request success', () => {
  const source = readFileSync(join(root, '..', 'public', 'assets', 'js', 'partner-area.js'), 'utf8');
  const decryptAt = source.indexOf('show(await decrypt(key), identity)');
  const loginPostAt = source.indexOf('postPartnerLead({');
  assert.ok(decryptAt > 0);
  assert.ok(loginPostAt > decryptAt);
  assert.match(source, /Incorrect ID or password|status\.dataset\.error/);
  assert.match(source, /if \(outcome === 'success'\)/);
  assert.match(source, /sessionStorage\.setItem\(IDENTITY_KEY/);
  assert.match(source, /sessionStorage\.removeItem\(IDENTITY_KEY\)/);
  assert.match(source, /console\.warn\('Partner Area verification could not be recorded.'\)/);
  assert.doesNotMatch(source, /ib-scheme\.json/);
});
