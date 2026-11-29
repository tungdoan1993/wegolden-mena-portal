import { escapeAttr, escapeHtml } from '../blog/html.js';
import { sectionHead } from '../templates/components.js';
import { countryFlag } from './flags.js';
import { SUPPORT_PROGRAMS } from './load.js';

const LOCALES = {
  en: 'en-GB',
  ar: 'ar-EG-u-nu-latn',
  fa: 'fa-IR-u-ca-gregory-nu-latn',
};

/** "2026-11" → "November 2026" / "نوفمبر 2026" / "نوامبر 2026" (Gregorian, Latin digits). */
export function formatMonth(isoMonth, lang) {
  const date = new Date(`${isoMonth}-01T12:00:00Z`);
  return new Intl.DateTimeFormat(LOCALES[lang] || 'en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatUsd(amount) {
  const hasFraction = Math.round(amount * 100) % 100 !== 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

function fillEscaped(template, values) {
  return escapeHtml(template).replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');
}

function ltr(value) {
  return `<bdi dir="ltr">${escapeHtml(value)}</bdi>`;
}

/** Office support and event sponsorship never show a dollar amount. */
export function rewardHtml(card, copy) {
  if (card.program === 'office-support') {
    if (card.city) return fillEscaped(copy.officeLine, { city: ltr(card.city) });
    return escapeHtml(copy.officeFallback);
  }
  if (card.program === 'event-sponsorship') {
    const city = card.city ? ltr(card.city) : '';
    const note = card.note ? ltr(card.note) : '';
    if (card.city && card.note) return fillEscaped(copy.eventLine, { city, note });
    if (card.city) return fillEscaped(copy.eventCity, { city });
    if (card.note) return fillEscaped(copy.eventNote, { note });
    return escapeHtml(copy.eventFallback);
  }
  if (card.amount_usd == null) return '';
  return ltr(formatUsd(card.amount_usd));
}

function unique(values) {
  const seen = new Set();
  const out = [];
  for (const value of values) {
    if (seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

function filterCss(programs, months) {
  const rules = [];
  for (const program of programs) {
    if (!/^[a-z0-9-]+$/.test(program)) continue;
    rules.push(
      `#latest-winners:has(input[name="winners-program"][value="${program}"]:checked) .winner-card:not([data-program="${program}"]){display:none}`,
    );
  }
  for (const month of months) {
    if (!/^\d{4}-\d{2}$/.test(month)) continue;
    rules.push(
      `#latest-winners:has(input[name="winners-month"][value="${month}"]:checked) .winner-card:not([data-month="${month}"]){display:none}`,
    );
  }
  return rules.length ? `<style>${rules.join('')}</style>` : '';
}

function tab(name, value, label, checked = false) {
  return `<label class="winners-tab"><input type="radio" name="${escapeAttr(name)}" value="${escapeAttr(value)}"${checked ? ' checked' : ''}> <span>${escapeHtml(label)}</span></label>`;
}

function filtersHtml(cards, copy, lang) {
  const programs = unique(cards.map((card) => card.program));
  const months = unique(cards.map((card) => card.month));
  const groups = [];
  if (programs.length > 1) {
    groups.push(`<fieldset>
      <legend>${escapeHtml(copy.filterProgram)}</legend>
      ${tab('winners-program', 'all', copy.filterAll, true)}
      ${programs.map((program) => tab('winners-program', program, copy.programs[program] || program)).join('')}
    </fieldset>`);
  }
  if (months.length > 1) {
    groups.push(`<fieldset>
      <legend>${escapeHtml(copy.filterMonth)}</legend>
      ${tab('winners-month', 'all', copy.filterAll, true)}
      ${months.map((month) => tab('winners-month', month, formatMonth(month, lang))).join('')}
    </fieldset>`);
  }
  if (!groups.length) return { html: '', css: '' };
  return {
    html: `<div class="winners-filters">${groups.join('')}</div>`,
    css: filterCss(programs.length > 1 ? programs : [], months.length > 1 ? months : []),
  };
}

function cardHtml(card, copy, lang) {
  const country = copy.countries[card.country] || card.country;
  const program = copy.programs[card.program] || card.program;
  const tier = copy.tiers[card.tier] || card.tier;
  const money = !SUPPORT_PROGRAMS.has(card.program);
  return `
    <article class="card winner-card" data-program="${escapeAttr(card.program)}" data-month="${escapeAttr(card.month)}">
      <h3 class="winner-card__name"><bdi dir="ltr">${escapeHtml(card.name_masked)}</bdi></h3>
      <p class="winner-card__country">${countryFlag(card.country)}<span>${escapeHtml(country)}</span></p>
      <p class="winner-card__program">${escapeHtml(program)}</p>
      <p class="winner-card__meta"><span class="tag">${escapeHtml(tier)}</span> <time datetime="${escapeAttr(card.month)}">${escapeHtml(formatMonth(card.month, lang))}</time></p>
      <p class="winner-card__reward${money ? ' winner-card__reward--amount' : ' winner-card__reward--note'}">${rewardHtml(card, copy)}</p>
    </article>`;
}

/**
 * Latest winners block. Empty string when there is nothing approved to show,
 * so the section is omitted entirely.
 */
export function renderWinners(ctx) {
  const cards = ctx.winners?.cards ?? [];
  if (!cards.length) return '';
  const copy = ctx.t.winners;
  const filters = filtersHtml(cards, copy, ctx.lang);
  const termsHref = ctx.page === 'partners' ? '#partner-terms' : `${ctx.href('partners')}#partner-terms`;
  const riskHref = ctx.page === 'partners' ? '#partner-risk' : `${ctx.href('partners')}#partner-risk`;
  const terms = `<a href="${escapeAttr(termsHref)}">${escapeHtml(copy.termsLink)}</a>`;
  const risk = `<a href="${escapeAttr(riskHref)}">${escapeHtml(copy.riskLink)}</a>`;
  const example = cards.some((card) => card.example);
  return `
    <section class="section winners-block${example ? ' winners-block--example' : ''}" id="latest-winners" aria-labelledby="latest-winners-title">
      ${filters.css}
      <div class="container">
        ${sectionHead({ eyebrow: copy.eyebrow, title: copy.title, sub: copy.lead, id: 'latest-winners-title' })}
        ${example ? `<p class="winners-example"><span class="tag">${escapeHtml(copy.example)}</span> ${escapeHtml(copy.exampleNote)}</p>` : ''}
        ${filters.html}
        <div class="winners-grid">
          ${cards.map((card) => cardHtml(card, copy, ctx.lang)).join('')}
        </div>
        <p class="footnote winners-compliance">${fillEscaped(copy.compliance, { terms })} ${risk}</p>
      </div>
    </section>`;
}
