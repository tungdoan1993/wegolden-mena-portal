import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from '../build.js';
import { config } from '../src/config.js';
import { hasRegionalTelegramBots, officialTelegramUrl, regionalTelegramBots } from '../src/telegram.js';
import { telegramFloat } from '../src/templates/telegram-float.js';

const ROOT = join(import.meta.dirname, '..');
const OFFICIAL = {
  en: 'https://t.me/wegoldenmena',
  ar: 'https://t.me/wegoldenmena',
  fa: 'https://t.me/wegoldeniran',
};

function dictionary(lang) {
  return JSON.parse(readFileSync(join(ROOT, 'src/i18n', `${lang}.json`), 'utf8'));
}

function ctxFor(lang, siteConfig = config) {
  return { t: dictionary(lang), lang, config: siteConfig };
}

function walkHtml(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkHtml(path));
    else if (entry.name.endsWith('.html')) out.push(path);
  }
  return out;
}

function cloneConfig(bots) {
  const next = structuredClone(config);
  next.links.telegramBots = { iran: '', ethiopia: '', ...bots };
  return next;
}

test('official Telegram channels stay on the language map and CS bot slots stay empty', () => {
  assert.equal(config.links.social.en.telegram, OFFICIAL.en);
  assert.equal(config.links.social.ar.telegram, OFFICIAL.ar);
  assert.equal(config.links.social.fa.telegram, OFFICIAL.fa);
  assert.equal(config.links.telegramBots.iran, '');
  assert.equal(config.links.telegramBots.ethiopia, '');
  assert.equal(hasRegionalTelegramBots(config), false);
  assert.deepEqual(regionalTelegramBots(config), []);
  const dumped = JSON.stringify(config.links);
  assert.equal(/wmt/i.test(dumped), false);
});

test('empty telegramBots renders a direct official link for each language', () => {
  for (const lang of ['en', 'ar', 'fa']) {
    const html = telegramFloat(ctxFor(lang));
    const t = dictionary(lang);
    assert.match(html, /data-telegram-float/);
    assert.match(html, new RegExp(`href="${OFFICIAL[lang]}" target="_blank" rel="noopener noreferrer"`));
    assert.match(html, new RegExp(t.telegramFloat.label));
    assert.doesNotMatch(html, /data-telegram-menu/);
    assert.doesNotMatch(html, /<details/);
    assert.equal(officialTelegramUrl(config, lang), OFFICIAL[lang]);
  }
});

test('populated telegramBots renders a regional menu without template changes', () => {
  const filled = cloneConfig({
    iran: 'https://t.me/fixture-iran-cs',
    ethiopia: 'https://t.me/fixture-ethiopia-cs',
  });
  assert.equal(hasRegionalTelegramBots(filled), true);
  for (const lang of ['en', 'ar', 'fa']) {
    const html = telegramFloat(ctxFor(lang, filled));
    const t = dictionary(lang);
    assert.match(html, /<details class="tg-float-wrap"/);
    assert.match(html, /data-telegram-menu/);
    assert.match(html, /role="menu"/);
    assert.match(html, new RegExp(`href="${OFFICIAL[lang]}" target="_blank" rel="noopener noreferrer"`));
    assert.match(html, /href="https:\/\/t\.me\/fixture-iran-cs" target="_blank" rel="noopener noreferrer"/);
    assert.match(html, /href="https:\/\/t\.me\/fixture-ethiopia-cs" target="_blank" rel="noopener noreferrer"/);
    assert.match(html, new RegExp(t.telegramFloat.official));
    assert.match(html, new RegExp(t.telegramFloat.iran));
    assert.match(html, new RegExp(t.telegramFloat.ethiopia));
  }

  const iranOnly = telegramFloat(ctxFor('en', cloneConfig({ iran: 'https://t.me/fixture-iran-cs' })));
  assert.match(iranOnly, /fixture-iran-cs/);
  assert.doesNotMatch(iranOnly, /fixture-ethiopia-cs/);
  assert.doesNotMatch(iranOnly, /Ethiopia support/);
});

test('built EN/AR/FA pages include the floating Telegram button and mobile header access', async () => {
  const out = mkdtempSync(join(tmpdir(), 'wg-telegram-'));
  try {
    await build({ out, root: ROOT, now: new Date() });
    let pages = 0;
    for (const lang of ['en', 'ar', 'fa']) {
      const files = walkHtml(join(out, lang)).filter((file) => {
        const html = readFileSync(file, 'utf8');
        return html.includes('class="site-header"');
      });
      assert.ok(files.length > 0, lang);
      for (const file of files) {
        const html = readFileSync(file, 'utf8');
        pages += 1;
        assert.match(html, /data-telegram-float/, file);
        assert.match(html, /class="tg-float"/, file);
        assert.match(
          html,
          new RegExp(`class="tg-float" href="${OFFICIAL[lang]}" target="_blank" rel="noopener noreferrer"`),
          file,
        );
        assert.doesNotMatch(html, /data-telegram-menu/, file);
        assert.match(html, /class="header-telegram"/, file);
        assert.match(html, /class="btn btn-telegram main-nav__telegram"/, file);
        assert.match(html, /class="btn btn-telegram"/, file);
        assert.match(html, /utility__telegram/, file);
        assert.equal(/wmt/i.test(html), false, file);
      }
    }
    assert.ok(pages >= 70, `expected the multilingual content set, got ${pages}`);
    const css = readFileSync(join(out, 'assets/css/site.css'), 'utf8');
    assert.match(css, /inset-inline-end:\s*16px/);
    assert.match(css, /\.tg-float \{/);
    assert.doesNotMatch(css, /\.tg-float[^{]*\{[^}]*animation:/);
    assert.doesNotMatch(css, /\.tg-float[^{]*\{[^}]*box-shadow:\s*0 0/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
