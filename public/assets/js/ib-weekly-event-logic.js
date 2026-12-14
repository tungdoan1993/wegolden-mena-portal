/**
 * Pure helpers for the IB weekly cash event board.
 * The browser script imports this file. It does not touch the DOM.
 * Qualification rules are not decided: a row's milestone is the id in the
 * file, and this module does not infer a tier from the score.
 */

export const STALE_MS = 24 * 60 * 60 * 1000;
export const REFRESH_MS = 5 * 60 * 1000;

export function applyTemplate(template, vars) {
  return String(template ?? '').replace(/\{(\w+)\}/g, (_, key) => (vars[key] == null ? '' : String(vars[key])));
}

export function localeText(value, lang) {
  if (typeof value === 'string') return value.trim();
  if (value && typeof value === 'object') {
    const pick = value[lang] ?? value.en;
    return typeof pick === 'string' ? pick.trim() : '';
  }
  return '';
}

/** Closed wins when the file says so, or when week_end has passed. */
export function phase(data, now) {
  const start = Date.parse(data?.week_start ?? '');
  const end = Date.parse(data?.week_end ?? '');
  const t = now.getTime();
  if (data?.status === 'closed') return 'closed';
  if (Number.isFinite(end) && t >= end) return 'closed';
  if (Number.isFinite(start) && t < start) return 'upcoming';
  if (data?.status === 'upcoming' && !Number.isFinite(start)) return 'upcoming';
  if (Number.isFinite(end) && t < end) return 'live';
  if (data?.status === 'live' || data?.status === 'upcoming') return data.status;
  return 'upcoming';
}

export function countdownTarget(data, phaseName) {
  if (phaseName === 'closed') return null;
  if (phaseName === 'upcoming') {
    const start = Date.parse(data?.week_start ?? '');
    return Number.isFinite(start) ? start : null;
  }
  const end = Date.parse(data?.week_end ?? '');
  return Number.isFinite(end) ? end : null;
}

export function splitDuration(ms) {
  const total = Math.max(0, Math.floor(Number(ms) / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

export function isStale(updatedAt, now) {
  const t = Date.parse(updatedAt ?? '');
  if (!Number.isFinite(t)) return true;
  return now.getTime() - t > STALE_MS;
}

export function formatDubai(iso, lang) {
  const t = Date.parse(iso ?? '');
  if (!Number.isFinite(t)) return '';
  const locale = lang === 'fa' ? 'fa-IR' : lang === 'ar' ? 'ar' : 'en-GB';
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'Asia/Dubai',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    numberingSystem: 'latn',
  }).format(t);
}

export function formatMoney(value, currency) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  const digits = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0, numberingSystem: 'latn' }).format(n);
  if (currency === 'USD') return `$${digits}`;
  return currency ? `${digits} ${currency}` : digits;
}

export function formatScore(value, unit) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  const digits = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, numberingSystem: 'latn' }).format(n);
  return unit ? `${digits} ${unit}` : digits;
}

export function poolRemainingRatio(remaining, total) {
  const left = Number(remaining);
  const cap = Number(total);
  if (!Number.isFinite(left) || !Number.isFinite(cap) || cap <= 0) return 0;
  return Math.min(1, Math.max(0, left / cap));
}

export function thresholdShare(threshold, max) {
  const t = Number(threshold);
  const m = Number(max);
  if (!Number.isFinite(t) || !Number.isFinite(m) || m <= 0) return 0;
  return Math.min(1, Math.max(0, t / m));
}

/** Drop an alias that could be an email, a URL, or a long account-style number. */
export function publicAlias(value) {
  const alias = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (alias.length < 2 || alias.length > 32) return '';
  if (/[@]|https?:|www\./i.test(alias)) return '';
  if (/\d{7,}/.test(alias)) return '';
  return alias;
}

export function orderedMilestones(list) {
  return [...(Array.isArray(list) ? list : [])].sort((a, b) => Number(a?.threshold) - Number(b?.threshold));
}

export function orderedRows(list) {
  const rank = (row) => {
    const n = Number(row?.rank);
    return Number.isFinite(n) ? n : Number.POSITIVE_INFINITY;
  };
  return [...(Array.isArray(list) ? list : [])].sort((a, b) => rank(a) - rank(b));
}

export function markedAt(rows, id) {
  if (!id || !Array.isArray(rows)) return 0;
  return rows.filter((row) => row && row.milestone_id === id && publicAlias(row.alias)).length;
}

export function milestoneLabel(milestones, id, lang) {
  if (!id) return '';
  const found = (Array.isArray(milestones) ? milestones : []).find((item) => item && item.id === id);
  return found ? localeText(found.label, lang) : '';
}
