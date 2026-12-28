import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from '../build.js';
import { config } from '../src/config.js';

const ROOT = join(import.meta.dirname, '..');
const LABELS = {
  en: 'WeGolden in 60 seconds',
  ar: 'WeGolden في 60 ثانية',
  fa: 'WeGolden در ۶۰ ثانیه',
};
const SOURCES = {
  en: 'Watch on LinkedIn',
  ar: 'شاهد على LinkedIn',
  fa: 'تماشا در LinkedIn',
};

test('built homepages ship a LinkedIn facade and no embed iframe on initial load', async () => {
  const out = mkdtempSync(join(tmpdir(), 'wg-linkedin-facade-'));
  try {
    await build({ out, root: ROOT, now: new Date('2026-12-15T12:00:00+04:00') });
    const embed = `https://www.linkedin.com/embed/feed/update/${config.introVideo.linkedinUrn}?compact=1`;

    for (const lang of ['en', 'ar', 'fa']) {
      const html = readFileSync(join(out, lang, 'index.html'), 'utf8');
      assert.doesNotMatch(html, /<iframe\b[^>]*\bsrc\s*=\s*["'][^"']*linkedin\.com/i, `${lang} homepage must not load a LinkedIn iframe`);
      assert.doesNotMatch(html, /<iframe\b[^>]*class=["'][^"']*video-embed--linkedin/i, `${lang} homepage must not include the LinkedIn iframe`);
      assert.match(html, /<a\b[^>]*\bdata-linkedin-facade\b/, `${lang} homepage must include the LinkedIn facade link`);
      assert.match(html, new RegExp(`data-embed-src="${embed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
      assert.match(html, new RegExp(`data-embed-title="${LABELS[lang]}"`));
      assert.match(html, new RegExp(`class="video-facade__label">${LABELS[lang]}`));
      assert.match(html, /class="video-facade__play"/);
      assert.match(html, /icon-play/);
      assert.match(html, new RegExp(`href="${config.introVideo.linkedinUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
      assert.match(html, new RegExp(`class="video-frame__source"[^>]*>${SOURCES[lang]}`));
      assert.doesNotMatch(html, /\sonclick\s*=/i);
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
