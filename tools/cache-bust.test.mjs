import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { build } from '../build.js';

const ROOT = join(import.meta.dirname, '..');

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(path));
    else out.push(path);
  }
  return out;
}

function hash8(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 8);
}

test('local stylesheets and scripts in dist carry a content hash', async () => {
  const out = mkdtempSync(join(tmpdir(), 'wg-cache-'));
  try {
    await build({ out, root: ROOT, now: new Date('2026-12-15T12:00:00+04:00') });
    const htmlFiles = walk(out).filter((file) => file.endsWith('.html'));
    assert.ok(htmlFiles.length > 10);
    let styled = 0;
    let scripted = 0;
    for (const file of htmlFiles) {
      const html = readFileSync(file, 'utf8');
      for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
        if (!/\brel\s*=\s*["']stylesheet["']/i.test(tag)) continue;
        const href = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
        assert.ok(href, tag);
        if (/^(?:https?:|\/\/)/i.test(href)) continue;
        assert.match(href, /\?v=[0-9a-f]{8}(?:#|$)/, `${file} ${href}`);
        const clean = href.split('#')[0].split('?')[0];
        const abs = resolve(dirname(file), clean);
        assert.equal(existsSync(abs), true, abs);
        assert.equal(href.includes(`?v=${hash8(abs)}`), true, `${href} should hash ${abs}`);
        styled++;
      }
      for (const tag of html.match(/<script\b[^>]*>/gi) || []) {
        const src = tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
        if (!src || /^(?:https?:|\/\/)/i.test(src)) continue;
        assert.match(src, /\?v=[0-9a-f]{8}(?:#|$)/, `${file} ${src}`);
        const clean = src.split('#')[0].split('?')[0];
        const abs = resolve(dirname(file), clean);
        assert.equal(existsSync(abs), true, abs);
        assert.equal(src.includes(`?v=${hash8(abs)}`), true, `${src} should hash ${abs}`);
        scripted++;
      }
    }
    assert.ok(styled > 0);
    assert.ok(scripted > 0);
    const css = readFileSync(join(out, 'assets/css/site.css'), 'utf8');
    assert.match(css, /pattern-star8-on-black\.svg\?v=[0-9a-f]{8}/);
    assert.match(css, /pattern-star8-on-yellow\.svg\?v=[0-9a-f]{8}/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('the weekly event feed is fetched with cache no-store', () => {
  const js = readFileSync(join(ROOT, 'public/assets/js/ib-weekly-event.js'), 'utf8');
  assert.match(js, /cache:\s*'no-store'/);
});
