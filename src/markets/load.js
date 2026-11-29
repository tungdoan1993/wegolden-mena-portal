import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mergeMarket } from './resolve.js';

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

function isPlainObject(value) {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Editions that are configured but not published. A disabled entry must not
 * appear in config.languages or config.editions, and the build adds no pages.
 */
export function assertPreparedEditions(data, { markets, languages, editions, where = 'src/markets/prepared-editions.json' } = {}) {
  if (!isPlainObject(data)) throw new Error(`${where} must be an object`);
  for (const [code, entry] of Object.entries(data)) {
    if (!/^[a-z]{2,3}$/.test(code)) throw new Error(`${where}: "${code}" must be a 2–3 letter code`);
    if (!isPlainObject(entry)) throw new Error(`${where}: "${code}" must be an object`);
    if (typeof entry.enabled !== 'boolean') throw new Error(`${where}: "${code}" needs enabled true or false`);
    if (typeof entry.market !== 'string' || !Object.prototype.hasOwnProperty.call(markets, entry.market)) {
      throw new Error(`${where}: "${code}" market must be a known market`);
    }
    if (entry.note != null && typeof entry.note !== 'string') throw new Error(`${where}: "${code}" note must be a string`);
    const published = languages.includes(code) || Object.prototype.hasOwnProperty.call(editions, code);
    if (entry.enabled) {
      if (!languages.includes(code) || editions[code] !== entry.market) {
        throw new Error(`${where}: "${code}" is enabled, so config.languages and config.editions must include it on market ${entry.market}`);
      }
    } else if (published) {
      throw new Error(`${where}: "${code}" is disabled and must not be a published language`);
    }
  }
}

export function loadPreparedEditions({ root, markets, languages, editions } = {}) {
  const file = join(root, 'src/markets/prepared-editions.json');
  if (!existsSync(file)) throw new Error('src/markets/prepared-editions.json is missing');
  const data = readJson(file);
  assertPreparedEditions(data, { markets, languages, editions });
  return data;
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
