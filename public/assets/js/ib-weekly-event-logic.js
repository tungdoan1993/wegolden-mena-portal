/**
 * Schedule and fund helpers for the public IB weekly cash event page.
 * Dates and the Golden Hour window come from the JSON. No DOM.
 */

export const REFRESH_MS = 5 * 60 * 1000;
export const STALE_MS = 24 * 60 * 60 * 1000;
const ZONE = 'Asia/Dubai';

export function applyTemplate(template, vars) {
  return String(template ?? '').replace(/\{(\w+)\}/g, (_, key) => (vars[key] == null ? '' : String(vars[key])));
}

export function formatMoney(value, lang) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  const numberingSystem = lang === 'fa' ? 'arabext' : 'latn';
  return `$${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0, numberingSystem }).format(n)}`;
}

export function poolRemaining(buckets) {
  return (Array.isArray(buckets) ? buckets : []).reduce((sum, item) => sum + (Number(item?.remaining) || 0), 0);
}

export function share(part, total) {
  const p = Number(part);
  const t = Number(total);
  if (!Number.isFinite(p) || !Number.isFinite(t) || t <= 0) return 0;
  return Math.min(1, Math.max(0, p / t));
}

export function isStale(updatedAt, now) {
  const t = Date.parse(updatedAt ?? '');
  if (!Number.isFinite(t)) return true;
  return now.getTime() - t > STALE_MS;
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

function dubaiDate(now) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function addDubaiDay(isoDate) {
  const next = Date.parse(`${isoDate}T12:00:00+04:00`) + 24 * 60 * 60 * 1000;
  return dubaiDate(new Date(next));
}

function clockOn(isoDate, hhmm) {
  const [hour, minute] = String(hhmm || '00:00').split(':');
  return Date.parse(`${isoDate}T${hour.padStart(2, '0')}:${String(minute || '0').padStart(2, '0')}:00+04:00`);
}

/** live during the window; otherwise the next opening instant. */
export function goldenHour(now, window) {
  const day = dubaiDate(now);
  const start = clockOn(day, window?.start || '20:00');
  const end = clockOn(day, window?.end || '21:00');
  const t = now.getTime();
  if (Number.isFinite(start) && Number.isFinite(end) && t >= start && t < end) {
    return { live: true, target: end };
  }
  if (Number.isFinite(start) && t < start) return { live: false, target: start };
  const tomorrow = clockOn(addDubaiDay(day), window?.start || '20:00');
  return { live: false, target: Number.isFinite(tomorrow) ? tomorrow : null };
}

export function findWeek(weeks, now) {
  const list = Array.isArray(weeks) ? weeks : [];
  const t = now.getTime();
  for (const week of list) {
    const start = Date.parse(week.start);
    const end = Date.parse(week.end);
    if (Number.isFinite(start) && Number.isFinite(end) && t >= start && t <= end) {
      return { week, phase: 'live' };
    }
  }
  if (list.length && t < Date.parse(list[0].start)) return { week: list[0], phase: 'upcoming' };
  if (list.length && t > Date.parse(list[list.length - 1].end)) return { week: list[list.length - 1], phase: 'closed' };
  return { week: list[0] || null, phase: 'upcoming' };
}

const LOCALES = { en: 'en-GB', ar: 'ar', fa: 'fa-IR' };

export function formatWhen(date, lang, timeZone) {
  const t = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(t.getTime())) return '';
  const options = {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    numberingSystem: lang === 'fa' ? 'arabext' : 'latn',
  };
  if (timeZone) options.timeZone = timeZone;
  return new Intl.DateTimeFormat(LOCALES[lang] || 'en-GB', options).format(t);
}

export function formatRange(start, end, lang) {
  const a = formatWhen(start, lang, ZONE);
  const b = formatWhen(end, lang, ZONE);
  if (!a || !b) return '';
  return `${a} – ${b}`;
}

/** Fixed per-event alias. Letters that look like digits (I, L, O, U) are left out. */
export const PUBLIC_ALIAS = /^WG-[0-9A-HJKMNP-TV-Z]{4,5}$/;

export function publicAlias(value) {
  const alias = String(value ?? '').trim().toUpperCase();
  return PUBLIC_ALIAS.test(alias) ? alias : '';
}

export function tickerMinutes(item, now) {
  if (Number.isFinite(Number(item?.minutes_ago))) return Math.max(0, Math.round(Number(item.minutes_ago)));
  const t = Date.parse(item?.at ?? '');
  if (!Number.isFinite(t)) return null;
  return Math.max(0, Math.round((now.getTime() - t) / 60000));
}
