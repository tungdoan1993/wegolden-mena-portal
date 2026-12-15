import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from '../build.js';
import { OFFERS } from '../src/promotions/offers.js';

const ROOT = join(import.meta.dirname, '..');
const LANGS = ['en', 'ar', 'fa'];

/** Terms controls that the old promotions overview linked, by offer slug. Savings had none. */
const TERMS = {
  goldflash: { labelKey: 'genericTermsCta', href: 'https://wegolden.com/goldflash' },
  bonus: { labelKey: 'bonusTermsCta', href: 'https://wegolden.com/20-tradable-bonus/' },
  bonus100: { labelKey: 'bonus100TermsCta', href: 'https://wegolden.com/bonus100/' },
  freeswap: { labelKey: 'genericTermsCta', href: 'https://wegolden.com/freeswap/' },
  'usdt-cash-rebate': { labelKey: 'rebateCta', href: 'https://my.wegolden.com' },
};

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(path));
    else out.push(path);
  }
  return out;
}

test('each promotion page exists in every language, and old promotions.html links are gone', async () => {
  const out = mkdtempSync(join(tmpdir(), 'wg-offers-'));
  try {
    await build({ out, root: ROOT, now: new Date('2026-12-15T12:00:00+04:00') });
    const dictionaries = Object.fromEntries(
      LANGS.map((lang) => [lang, JSON.parse(readFileSync(join(ROOT, 'src/i18n', `${lang}.json`), 'utf8'))]),
    );
    const sitemap = readFileSync(join(out, 'sitemap.xml'), 'utf8');
    assert.doesNotMatch(sitemap, /promotions\.html/);

    for (const lang of LANGS) {
      const risk = dictionaries[lang].footer.risk;
      for (const offer of OFFERS) {
        const file = join(out, lang, 'promotions', `${offer.slug}.html`);
        const html = readFileSync(file, 'utf8');
        const dir = lang === 'en' ? 'ltr' : 'rtl';
        const url = `https://wegoldenpartners.com/${lang}/promotions/${offer.slug}.html`;
        assert.match(html, new RegExp(`<html lang="${lang}" dir="${dir}">`));
        assert.match(html, new RegExp(`rel="canonical" href="${url}"`));
        for (const alt of LANGS) {
          assert.match(
            html,
            new RegExp(`hreflang="${alt}" href="https://wegoldenpartners.com/${alt}/promotions/${offer.slug}.html"`),
          );
        }
        assert.match(html, new RegExp(`hreflang="x-default" href="https://wegoldenpartners.com/en/promotions/${offer.slug}.html"`));
        assert.equal(html.includes(risk), true, `${lang} ${offer.slug} risk warning`);
        assert.match(html, new RegExp(`<title>[^<]*${dictionaries[lang].pages.promotions[offer.titleKey].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
        assert.match(sitemap, new RegExp(`${url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
        const terms = TERMS[offer.slug];
        if (terms) {
          const label = dictionaries[lang].pages.promotions[terms.labelKey];
          const visible = html.replace(/<[^>]+>/g, '');
          assert.match(html, new RegExp(`href="${terms.href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}" target="_blank" rel="noopener"`));
          assert.equal(visible.includes(label), true, `${lang} ${offer.slug} terms label`);
        }
      }

      const stub = readFileSync(join(out, lang, 'promotions.html'), 'utf8');
      assert.match(stub, /noindex, nofollow/);
      assert.match(stub, new RegExp(`rel="canonical" href="https://wegoldenpartners.com/${lang}/promotions/goldflash.html"`));
      assert.match(stub, /http-equiv="refresh" content="0; url=promotions\/goldflash.html"/);
      assert.match(stub, /usdt-cash-rebate-2026-12/);
      assert.match(stub, /"freeswap":"promotions\/freeswap.html"/);
      for (const offer of OFFERS) {
        assert.match(stub, new RegExp(`href="promotions/${offer.slug}.html"`));
      }

      const home = readFileSync(join(out, lang, 'index.html'), 'utf8');
      const menuAt = home.indexOf('id="promo-menu"');
      const nav = home.slice(home.lastIndexOf('<li class="nav-drop"', menuAt), home.indexOf('</div>\n  </li>', menuAt));
      assert.match(home, /<button type="button" class="nav-drop__link"/);
      assert.doesNotMatch(nav, /nav-drop__all/);
      assert.doesNotMatch(nav, /href="[^"]*promotions\.html/);
      for (const offer of OFFERS) {
        const href = `promotions/${offer.slug}.html`;
        assert.match(nav, new RegExp(`href="${href}"`));
        assert.equal(readFileSync(join(out, lang, href), 'utf8').length > 0, true);
      }
      const swapTitle = dictionaries[lang].pages.promotions.swapTitle;
      assert.equal(nav.includes(swapTitle), true, `${lang} dropdown uses the Free Swap page title`);
      assert.equal(home.includes(dictionaries[lang].promos.more), false, `${lang} still shows the overview button`);
      const gold = readFileSync(join(out, lang, 'promotions/goldflash.html'), 'utf8');
      const stripAt = gold.indexOf('section--promos');
      const strip = gold.slice(stripAt, gold.indexOf('</section>', stripAt));
      assert.doesNotMatch(strip, /href="goldflash\.html"/);
      assert.match(strip, /href="freeswap\.html"/);
    }

    for (const file of walk(out).filter((item) => item.endsWith('.html'))) {
      if (file.endsWith(`${join('en', 'promotions.html')}`) || file.endsWith(`${join('ar', 'promotions.html')}`) || file.endsWith(`${join('fa', 'promotions.html')}`)) {
        continue;
      }
      const html = readFileSync(file, 'utf8');
      assert.doesNotMatch(html, /href="(?:\.\.\/)*promotions\.html(?:#[^"]*)?"/, file);
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
