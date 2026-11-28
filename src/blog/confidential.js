import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Same confidential-figure check as tools/site-check.mjs.
 * Amounts are matched as salted SHA-256 hashes from tools/site-check.config.json.
 * Phrase patterns, when present, come from private/site-check.config.json.
 * This function never returns the matched text.
 */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function amountTokens(text) {
  const norm = String(text)
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/(\d)[,\u066C\u060C\u00A0\u202F](?=\d{3}(?!\d))/g, '$1');
  return norm.match(/\d+/g) || [];
}

function hashAmount(salt, token) {
  return createHash('sha256').update(`${salt}:${token}`).digest('hex');
}

function loadSpec() {
  const cfg = JSON.parse(readFileSync(join(ROOT, 'tools/site-check.config.json'), 'utf8'));
  const spec = cfg.confidential || {};
  let patterns = [];
  const privPath = join(ROOT, 'private/site-check.config.json');
  if (existsSync(privPath)) {
    try {
      const priv = JSON.parse(readFileSync(privPath, 'utf8'));
      if (Array.isArray(priv.confidentialPatterns)) {
        patterns = priv.confidentialPatterns.filter((pattern) => typeof pattern === 'string' && pattern);
      }
    } catch {
      /* site-check reports a private-file read failure; the hash check still runs */
    }
  }
  return { salt: spec.salt || '', hashes: new Set(spec.hashes || []), patterns };
}

let cached;
function spec() {
  if (!cached) cached = loadSpec();
  return cached;
}

export function containsConfidential(text) {
  const { salt, hashes, patterns } = spec();
  if (salt && hashes.size) {
    for (const token of new Set(amountTokens(text))) {
      if (hashes.has(hashAmount(salt, token))) return true;
    }
  }
  for (const pattern of patterns) {
    try {
      if (new RegExp(pattern).test(String(text))) return true;
    } catch {
      /* ignore a bad private pattern */
    }
  }
  return false;
}
