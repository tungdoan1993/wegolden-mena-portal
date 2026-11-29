import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mergeMarket } from './resolve.js';

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

/**
 * global.json is the base. ir.json overrides only the keys it declares.
 * --drafts appends tools/fixtures/markets/promotions.json. Those ids never ship in a normal build.
 */
export function loadMarkets({ root, drafts = false } = {}) {
  const global = readJson(join(root, 'src/markets/global.json'));
  const irFile = join(root, 'src/markets/ir.json');
  const ir = mergeMarket(global, existsSync(irFile) ? readJson(irFile) : {});
  let extras = [];
  if (drafts) {
    const fixture = join(root, 'tools/fixtures/markets/promotions.json');
    if (existsSync(fixture)) {
      extras = readJson(fixture);
      if (!Array.isArray(extras)) throw new Error('tools/fixtures/markets/promotions.json must be an array');
    }
  }
  const withExtras = (doc) => (extras.length ? { ...doc, promotions: [...(doc.promotions ?? []), ...extras] } : doc);
  return { global: withExtras(global), ir: withExtras(ir) };
}

/** Draft promo copy, merged onto the language files only when --drafts is set. */
export function mergeDraftCopy(dictionaries, { root, drafts = false } = {}) {
  if (!drafts) return dictionaries;
  const next = { ...dictionaries };
  for (const lang of Object.keys(next)) {
    const file = join(root, 'tools/fixtures/markets/i18n', `${lang}.json`);
    if (existsSync(file)) next[lang] = mergeMarket(next[lang], readJson(file));
  }
  return next;
}
