import { dubaiDate } from '../blog/dates.js';

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const STRIP_FIELDS = ['icon', 'tag', 'value', 'title', 'body'];

function isPlainObject(value) {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Market `ir` inherits `global`. Objects merge key by key.
 * Arrays and scalars are replaced only when the override declares that key.
 */
export function mergeMarket(base, override) {
  if (override === undefined) return base;
  if (!isPlainObject(base) || !isPlainObject(override)) return override;
  const merged = { ...base };
  for (const key of Object.keys(override)) {
    const value = override[key];
    if (value === undefined) continue;
    merged[key] = isPlainObject(value) && isPlainObject(base[key]) ? mergeMarket(base[key], value) : value;
  }
  return merged;
}

function lookup(root, path) {
  if (typeof path !== 'string' || !path) return undefined;
  return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), root);
}

function assertPromo(promo, where) {
  const id = promo && typeof promo.id === 'string' ? promo.id : '';
  if (!ID.test(id)) throw new Error(`${where}: promo id must be lowercase words separated by hyphens`);
  if (typeof promo.enabled !== 'boolean') throw new Error(`${where}: ${id} enabled must be true or false`);
  if (!Array.isArray(promo.markets) || !promo.markets.length || promo.markets.some((market) => !ID.test(market))) {
    throw new Error(`${where}: ${id} markets must list one or more market ids`);
  }
  for (const key of ['start', 'end']) {
    const value = promo[key];
    if (value != null && (typeof value !== 'string' || !DATE.test(value))) {
      throw new Error(`${where}: ${id} ${key} must be YYYY-MM-DD or null`);
    }
  }
  if (promo.start != null && promo.end != null && promo.start > promo.end) {
    throw new Error(`${where}: ${id} start is after end`);
  }
  const copy = promo.copy;
  if (!isPlainObject(copy) || typeof copy.strip !== 'string' || typeof copy.topbar !== 'string') {
    throw new Error(`${where}: ${id} copy.strip and copy.topbar must be i18n paths`);
  }
}

/** Inclusive Asia/Dubai calendar window. A null or omitted start or end is open on that side. */
export function promoIsLive(promo, { market, today }) {
  if (promo.enabled !== true) return false;
  if (!promo.markets.includes(market)) return false;
  if (promo.start != null && promo.start > today) return false;
  if (promo.end != null && promo.end < today) return false;
  return true;
}

function attachCopy(promo, t, where) {
  const strip = lookup(t, promo.copy.strip);
  if (!isPlainObject(strip)) throw new Error(`${where}: ${promo.id} is missing i18n ${promo.copy.strip}`);
  for (const field of STRIP_FIELDS) {
    if (typeof strip[field] !== 'string' || !strip[field]) {
      throw new Error(`${where}: ${promo.id} i18n ${promo.copy.strip}.${field} must be a non-empty string`);
    }
  }
  const topbar = lookup(t, promo.copy.topbar);
  if (typeof topbar !== 'string' || !topbar) {
    throw new Error(`${where}: ${promo.id} is missing i18n ${promo.copy.topbar}`);
  }
  return {
    id: promo.id,
    icon: strip.icon,
    tag: strip.tag,
    value: strip.value,
    title: strip.title,
    body: strip.body,
    topbar,
    layout: promo.layout ?? (promo.id === 'freeswap' ? 'swap' : 'card'),
  };
}

/** Promos for one edition: enabled, in the Dubai window, and listed for this market. */
export function resolvePromos(marketDoc, { market, t, now = new Date(), where = 'markets' } = {}) {
  const promotions = marketDoc?.promotions ?? [];
  if (!Array.isArray(promotions)) throw new Error(`${where}: promotions must be an array`);
  const seen = new Set();
  for (const promo of promotions) {
    assertPromo(promo, where);
    if (seen.has(promo.id)) throw new Error(`${where}: duplicate promo id "${promo.id}"`);
    seen.add(promo.id);
  }
  const today = dubaiDate(now);
  return promotions.filter((promo) => promoIsLive(promo, { market, today })).map((promo) => attachCopy(promo, t, where));
}

/** Topbar sentence from the live promos, in market-file order. Empty when none are live. */
export function topbarSentence(promos, t) {
  const parts = promos.map((promo) => promo.topbar).filter((part) => typeof part === 'string' && part);
  if (!parts.length) return '';
  const prefix = t?.topbar?.prefix ?? '';
  const separator = t?.topbar?.separator ?? ' · ';
  const suffix = t?.topbar?.suffix ?? '';
  return `${prefix}${parts.join(separator)}${suffix}`;
}
