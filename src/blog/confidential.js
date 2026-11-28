import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CONFIG = join(dirname(fileURLToPath(import.meta.url)), '../../tools/site-check.config.json');

/** Same patterns as tools/site-check.mjs (tools/site-check.config.json). */
export function confidentialPatterns() {
  const cfg = JSON.parse(readFileSync(CONFIG, 'utf8'));
  return cfg.confidentialPatterns;
}

/**
 * Return the matched text, or null. Callers that build the public site must not print it.
 * tools/site-check.mjs is the other caller and keeps its own report wording.
 */
export function findConfidentialMatch(text, patterns = confidentialPatterns()) {
  const hay = String(text);
  for (const pat of patterns) {
    const hit = hay.match(new RegExp(pat));
    if (hit) return hit[0];
  }
  return null;
}
