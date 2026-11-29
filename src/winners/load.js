import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { containsConfidential } from '../blog/confidential.js';

/**
 * Monthly IB winner lists.
 * Published cards come only from files with both approved_by and approved_at.
 * Winners with consent "no" are omitted. Example files render only with drafts.
 * The schema has no rank field. Top order is newest month, then array order.
 * Each edition keeps countries in its market allowlist, then at most WINNER_LIMIT.
 */

export const PROGRAMS = [
  'power-rewards',
  'welcome-ib-bonus',
  'global-rankings',
  'partners-league-s1',
  'office-support',
  'event-sponsorship',
];

export const SUPPORT_PROGRAMS = new Set(['office-support', 'event-sponsorship']);

/** Given name containing ***, then a space, then one capital initial and a period. */
export const MASKED_NAME = /^[^\s*]+\*\*\*[^\s*]+ [A-Z]\.$/;

export const WINNER_LIMIT = 5;

const COUNTRY_CODE = /^[A-Z]{2}$/;

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const IB_ID = /\bIB[\s#:_./-]*\d{3,}\b/i;
const PROGRAM_SET = new Set(PROGRAMS);

export class WinnersBuildError extends Error {
  constructor(errors) {
    super(`Winners build failed:\n${errors.map((error) => `- ${error}`).join('\n')}`);
    this.name = 'WinnersBuildError';
    this.errors = errors;
  }
}

function displayPath(root, file) {
  const rel = relative(root, file);
  return rel.startsWith('..') || rel === '' ? file : rel;
}

export function normalizeDigits(text) {
  return String(text)
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)));
}

function groupedPhone(value) {
  const re = /(?<!\d)\+?(?:\d{1,4}[\s().-]*){2,}\d{2,4}(?!\d)/g;
  for (const match of value.matchAll(re)) {
    const digits = match[0].replace(/\D/g, '');
    const groups = match[0].match(/\d+/g) || [];
    if (digits.length >= 7 && (groups.length >= 3 || match[0].trim().startsWith('+'))) return true;
  }
  return false;
}

/**
 * Classify a piece of winner-file text.
 * Returns "email", "phone", or "ib-id", or "" when the text is safe to publish.
 * Dates (YYYY-MM and YYYY-MM-DD) are ignored so approval dates are not phone numbers.
 */
export function sensitiveKind(text) {
  const value = normalizeDigits(text);
  if (EMAIL.test(value)) return 'email';
  const stripped = value.replace(/\b\d{4}-\d{2}(?:-\d{2})?\b/g, ' ');
  if (IB_ID.test(stripped)) return 'ib-id';
  if (/\d{7,}/.test(stripped)) return 'phone';
  if (groupedPhone(stripped)) return 'phone';
  return '';
}

const SENSITIVE_LABEL = {
  email: 'an email address',
  phone: 'a phone number',
  'ib-id': 'an IB ID',
};

function isYearMonth(value) {
  if (!/^\d{4}-\d{2}$/.test(value)) return false;
  const month = Number(value.slice(5));
  return month >= 1 && month <= 12;
}

function isIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function nonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function validAmount(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value >= 1_000_000) return false;
  const cents = Math.round(value * 100);
  return Math.abs(value * 100 - cents) <= 1e-6;
}

function walkSensitive(value, path, where, errors) {
  if (typeof value === 'string') {
    const kind = sensitiveKind(value);
    if (kind) errors.push(`${where}: ${path} looks like ${SENSITIVE_LABEL[kind]}`);
    return;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const digits = String(Math.trunc(Math.abs(value)));
    if (digits.length >= 7) errors.push(`${where}: ${path} looks like ${SENSITIVE_LABEL.phone}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkSensitive(item, `${path}[${index}]`, where, errors));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      walkSensitive(item, path ? `${path}.${key}` : key, where, errors);
    }
  }
}

function checkTextField(value, path, where, errors, { max = 80, required = false } = {}) {
  if (value == null || value === '') {
    if (required) errors.push(`${where}: ${path} is required`);
    return null;
  }
  if (typeof value !== 'string') {
    errors.push(`${where}: ${path} must be a string`);
    return null;
  }
  const text = value.trim();
  if (!text) {
    if (required) errors.push(`${where}: ${path} is required`);
    return null;
  }
  if (text.length > max || /[\r\n]/.test(text)) errors.push(`${where}: ${path} is not a short single-line value`);
  return text;
}

function parseDocument(raw, where) {
  const errors = [];
  if (containsConfidential(raw)) {
    errors.push(`${where}: winners text matches a confidential reward figure`);
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return { errors: [...errors, `${where}: invalid JSON`] };
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { errors: [...errors, `${where}: file must be a JSON object`] };
  }
  walkSensitive(data, 'file', where, errors);

  const month = typeof data.month === 'string' ? data.month.trim() : '';
  if (!isYearMonth(month)) errors.push(`${where}: month must be YYYY-MM`);
  const expected = basename(where, '.json');
  if (month && expected !== month && /^\d{4}-\d{2}$/.test(expected)) {
    errors.push(`${where}: month "${month}" does not match file name`);
  }

  const approvedBy = nonEmpty(data.approved_by);
  const approvedAt = nonEmpty(data.approved_at);
  if (approvedBy !== approvedAt) {
    errors.push(`${where}: approved_by and approved_at must both be set, or both left empty`);
  }
  let approvedAtValue = '';
  if (approvedAt) {
    approvedAtValue = data.approved_at.trim();
    if (!isIsoDate(approvedAtValue)) errors.push(`${where}: approved_at must be YYYY-MM-DD`);
  }

  if (data.example != null && typeof data.example !== 'boolean') errors.push(`${where}: example must be true or false`);

  if (!Array.isArray(data.winners)) errors.push(`${where}: winners must be an array`);
  const winners = [];
  if (Array.isArray(data.winners)) {
    data.winners.forEach((winner, index) => {
      const at = `winners[${index}]`;
      if (!winner || typeof winner !== 'object' || Array.isArray(winner)) {
        errors.push(`${where}: ${at} must be an object`);
        return;
      }
      if (Object.prototype.hasOwnProperty.call(winner, 'rank')) {
        errors.push(`${where}: ${at}.rank is not a schema field; top order is the winners array order`);
      }
      const name = checkTextField(winner.name_masked, `${at}.name_masked`, where, errors, { max: 40, required: true });
      if (name && !MASKED_NAME.test(name)) {
        errors.push(`${where}: ${at}.name_masked must be a masked given name containing ***, then a space and one capital initial`);
      }
      const country = checkTextField(winner.country, `${at}.country`, where, errors, { max: 2, required: true });
      if (country && !/^[A-Z]{2}$/.test(country)) errors.push(`${where}: ${at}.country must be a two-letter code`);
      const program = checkTextField(winner.program, `${at}.program`, where, errors, { max: 40, required: true });
      if (program && !PROGRAM_SET.has(program)) errors.push(`${where}: ${at}.program is not a known programme`);
      const tier = checkTextField(winner.tier, `${at}.tier`, where, errors, { max: 40, required: true });
      const city = checkTextField(winner.city, `${at}.city`, where, errors, { max: 80 });
      const note = checkTextField(winner.note, `${at}.note`, where, errors, { max: 80 });
      const consent = winner.consent;
      if (consent !== 'yes' && consent !== 'no') errors.push(`${where}: ${at}.consent must be "yes" or "no"`);
      const support = SUPPORT_PROGRAMS.has(program);
      if (!support && winner.amount_usd == null) errors.push(`${where}: ${at}.amount_usd is required`);
      if (winner.amount_usd != null && !validAmount(winner.amount_usd)) {
        errors.push(`${where}: ${at}.amount_usd must be a non-negative amount`);
      }
      winners.push({
        name_masked: name,
        country,
        program,
        tier,
        city,
        note,
        consent,
        amount_usd: winner.amount_usd == null ? null : winner.amount_usd,
      });
    });
  }

  return {
    errors,
    doc: {
      month,
      approved: approvedBy && approvedAt && isIsoDate(approvedAtValue),
      example: data.example === true,
      winners,
    },
  };
}

function listFiles(roots) {
  const files = [];
  for (const dir of roots) {
    if (!dir || !existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      if (/^\d{4}-\d{2}\.json$/.test(name)) files.push(join(dir, name));
    }
  }
  return files;
}

/**
 * Country allowlist for one market. An empty array is valid and shows nobody.
 * @returns {string[]}
 */
export function winnerRegions(marketDoc, market = 'market') {
  const regions = marketDoc?.winners?.regions;
  if (!Array.isArray(regions)) {
    throw new Error(`market ${market}: winners.regions must be an array of country codes`);
  }
  const seen = new Set();
  for (const code of regions) {
    if (typeof code !== 'string' || !COUNTRY_CODE.test(code)) {
      throw new Error(`market ${market}: winners.regions entries must be two-letter country codes`);
    }
    if (seen.has(code)) throw new Error(`market ${market}: winners.regions lists ${code} more than once`);
    seen.add(code);
  }
  return regions;
}

/**
 * Public list for one edition: region allowlist, then the first `limit` cards.
 * Cards must already be in top order (newest month, then file order).
 * The block, its programme and month tabs, and any ticker all use this list.
 */
export function selectWinners(cards, { regions, limit = WINNER_LIMIT } = {}) {
  if (!Array.isArray(regions)) throw new Error('winners regions must be an array');
  if (!Number.isInteger(limit) || limit < 0) throw new Error('winners limit must be a non-negative integer');
  const allowed = new Set(regions);
  const picked = [];
  for (const card of cards) {
    if (!allowed.has(card.country)) continue;
    picked.push(card);
    if (picked.length >= limit) break;
  }
  return picked;
}

/**
 * Load every YYYY-MM.json under roots, in top order, with consent "no" removed.
 * The per-edition cap is selectWinners, not this loader.
 * @returns {{ cards: object[], skipped: { month: string, reason: string }[] }}
 */
export function loadWinners({ roots, root, drafts = false, limit = Infinity } = {}) {
  const errors = [];
  const docs = [];
  for (const file of listFiles(roots)) {
    const where = displayPath(root, file);
    const parsed = parseDocument(readFileSync(file, 'utf8'), where);
    errors.push(...parsed.errors);
    if (parsed.doc) docs.push(parsed.doc);
  }
  if (errors.length) throw new WinnersBuildError(errors);

  const skipped = [];
  const publishable = [];
  for (const doc of docs) {
    if (!doc.approved) {
      skipped.push({ month: doc.month, reason: 'not approved' });
      continue;
    }
    if (doc.example && !drafts) {
      skipped.push({ month: doc.month, reason: 'example data is preview-only' });
      continue;
    }
    publishable.push(doc);
  }

  const seen = new Set();
  const dupes = [];
  for (const doc of publishable) {
    if (seen.has(doc.month)) dupes.push(`${doc.month}: more than one approved winners file`);
    seen.add(doc.month);
  }
  if (dupes.length) throw new WinnersBuildError(dupes.map((item) => item));

  publishable.sort((a, b) => b.month.localeCompare(a.month));
  const cards = [];
  for (const doc of publishable) {
    for (const winner of doc.winners) {
      if (winner.consent !== 'yes') continue;
      cards.push({
        name_masked: winner.name_masked,
        country: winner.country,
        program: winner.program,
        tier: winner.tier,
        city: winner.city,
        note: winner.note,
        amount_usd: SUPPORT_PROGRAMS.has(winner.program) ? null : winner.amount_usd,
        month: doc.month,
        example: doc.example,
      });
      if (cards.length >= limit) return { cards, skipped };
    }
  }
  return { cards, skipped };
}
