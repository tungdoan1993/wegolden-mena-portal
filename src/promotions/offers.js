import { escapeAttr, escapeHtml } from '../seo.js';
import { pageHero, dataTable, noteList, button } from '../templates/components.js';
import { formatPromoText } from '../templates/promo-popup.js';

/** Longer than the popup token list so amounts and leverage stay in order in Arabic and Farsi. */
const REBATE_TOKENS = ['5,000 USDT', '2,000', 'USD 30', '1:1000', '20%', '120'];

/**
 * One generator for every trader offer page.
 * Copy stays in i18n pages.promotions and promos.items. Dates stay in src/markets.
 * Savings and the USDT rebate are standing pages: they are not in the market file,
 * so they have no end date.
 */
export const MAIN_OFFER = 'goldflash';

export const OFFERS = [
  {
    slug: 'goldflash',
    kind: 'points',
    titleKey: 'goldTitle',
    leadKey: 'goldLead',
    pointsKey: 'goldPoints',
    termsLabelKey: 'genericTermsCta',
    termsKey: 'goldflash',
    navItem: 'goldflash',
    card: true,
  },
  {
    slug: 'bonus100',
    kind: 'points',
    titleKey: 'bonus100Title',
    leadKey: 'bonus100Lead',
    pointsKey: 'bonus100Points',
    termsLabelKey: 'bonus100TermsCta',
    termsKey: 'bonus100',
    navItem: 'bonus100',
    card: true,
    eligibility: true,
  },
  {
    slug: 'bonus',
    kind: 'points',
    titleKey: 'bonusTitle',
    leadKey: 'bonusLead',
    pointsKey: 'bonusPoints',
    termsLabelKey: 'bonusTermsCta',
    termsKey: 'bonus',
    navItem: 'bonus',
    card: true,
    eligibility: true,
  },
  {
    slug: 'freeswap',
    kind: 'swap',
    titleKey: 'swapTitle',
    leadKey: 'swapLead',
    termsLabelKey: 'genericTermsCta',
    termsKey: 'freeswap',
    navKey: 'swapTitle',
  },
  {
    slug: 'usdt-cash-rebate',
    kind: 'rebate',
    titleKey: 'rebateTitle',
    leadKey: 'rebateLead',
    navKey: 'rebateTitle',
  },
  {
    slug: 'savings',
    kind: 'savings',
    titleKey: 'savingsTitle',
    leadKey: 'savingsLead',
    descriptionKey: 'savingsDescription',
    navKey: 'savingsTitle',
  },
];

/** Old promotions.html hashes, including the cash-rebate popup id. */
export const HASH_TARGETS = {
  goldflash: 'goldflash',
  bonus100: 'bonus100',
  bonus: 'bonus',
  freeswap: 'freeswap',
  'usdt-cash-rebate': 'usdt-cash-rebate',
  'usdt-cash-rebate-2026-12': 'usdt-cash-rebate',
  savings: 'savings',
};

const SLUGS = new Set(OFFERS.map((offer) => offer.slug));

export function offerBySlug(slug) {
  return OFFERS.find((offer) => offer.slug === slug) || null;
}

/** Relative URL of an offer page from the current page. Empty when the id has no page. */
export function offerHref(ctx, slug) {
  if (!SLUGS.has(slug)) return '';
  const page = String(ctx.page || '');
  if (page.startsWith('promotions/')) return `${slug}.html`;
  if (page === 'ib-weekly-cash-event-terms') return `../../promotions/${slug}.html`;
  if (page === 'ib-weekly-cash-event') return `../promotions/${slug}.html`;
  return `promotions/${slug}.html`;
}

export function offerNavLabel(t, offer) {
  if (offer.navItem) return t.promos.items[offer.navItem].title;
  return t.pages.promotions[offer.navKey];
}

export function offerCopy(t, offer) {
  const p = t.pages.promotions;
  const lead = p[offer.leadKey];
  const explicit = offer.descriptionKey ? p[offer.descriptionKey] : '';
  const description = typeof explicit === 'string' && explicit.trim() ? explicit : lead;
  return { title: p[offer.titleKey], lead, description };
}

function cardHead(t, slug) {
  const item = t.promos.items[slug];
  if (!item) return '';
  return `<div class="promo-card__top"><span class="tag">${item.tag}</span><span class="promo-card__value" dir="ltr">${item.value}</span></div>`;
}

function termsControl(ctx, offer, p) {
  if (offer.kind === 'rebate') {
    return button(formatPromoText(p.rebateCta, REBATE_TOKENS), ctx.config.links.clientArea, 'link', {
      arrow: true,
      external: true,
    });
  }
  const href = offer.termsKey ? ctx.config.promoTerms[offer.termsKey] : '';
  if (!href) return '';
  return button(p[offer.termsLabelKey], href, 'link', { arrow: true, external: true });
}

function footnote(text) {
  return `<p class="footnote">${text}</p>`;
}

export function renderOffer(ctx, offer) {
  const p = ctx.t.pages.promotions;
  const copy = offerCopy(ctx.t, offer);
  const title = offer.kind === 'rebate' ? formatPromoText(copy.title, REBATE_TOKENS) : copy.title;
  const lead = offer.kind === 'rebate' ? formatPromoText(copy.lead, REBATE_TOKENS) : copy.lead;
  const note = footnote(ctx.t.promos.note);
  let body = '';
  if (offer.kind === 'points') {
    const points = noteList(p[offer.pointsKey]);
    body = `
    <section class="section offer" id="${offer.slug}">
      <div class="container">
        <article class="card promo-detail__card">
          ${offer.card ? cardHead(ctx.t, offer.slug) : ''}
          ${points}
          ${termsControl(ctx, offer, p)}
          ${offer.eligibility ? footnote(p.eligibility) : ''}
        </article>
        ${note}
      </div>
    </section>`;
  } else if (offer.kind === 'swap') {
    body = `
    <section class="section section--alt offer" id="freeswap">
      <div class="container">
        <div class="split">
          <div>
            ${noteList(p.swapNotes)}
            ${termsControl(ctx, offer, p)}
          </div>
          ${dataTable(p.swapCols, p.swapRows, { highlightLast: true, label: p.swapTitle })}
        </div>
        ${note}
      </div>
    </section>`;
  } else if (offer.kind === 'rebate') {
    body = `
    <section class="section offer" id="usdt-cash-rebate">
      <div class="container">
        <article class="card promo-detail__card">
          ${noteList(p.rebatePoints.map((item) => formatPromoText(item, REBATE_TOKENS)))}
          ${termsControl(ctx, offer, p)}
        </article>
        ${note}
      </div>
    </section>`;
  } else {
    body = `
    <section class="section offer" id="savings">
      <div class="container">
        ${dataTable(p.savingsCols, p.savingsRows, { highlightLast: true, label: p.savingsTitle })}
        ${footnote(p.savingsNote)}
        ${note}
      </div>
    </section>`;
  }
  return `
    ${pageHero({ title, lead }, ctx)}
    ${body}`;
}

/** Tiny noindex page so old /promotions.html links and hashes still resolve. */
export function redirectHtml({ lang, dir, title, canonical, defaultHref, labels }) {
  const map = Object.fromEntries(
    Object.entries(HASH_TARGETS).map(([hash, slug]) => [hash, `promotions/${slug}.html`]),
  );
  const items = OFFERS.map(
    (offer, index) =>
      `<li><a href="${escapeAttr(`promotions/${offer.slug}.html`)}">${escapeHtml(labels[index])}</a></li>`,
  ).join('\n');
  const safeTitle = escapeHtml(title);
  const script = `(function(){var map=${JSON.stringify(map)};var id=(location.hash||"").replace(/^#/,"");if(!map[id])return;var meta=document.querySelector('meta[http-equiv="refresh"]');if(meta)meta.setAttribute("content","0; url="+map[id]);location.replace(map[id]);})();`;
  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<link rel="canonical" href="${escapeAttr(canonical)}">
<title>${safeTitle}</title>
<meta http-equiv="refresh" content="0; url=${escapeAttr(defaultHref)}">
<script>${script}</script>
</head>
<body>
<p><a href="${escapeAttr(defaultHref)}">${safeTitle}</a></p>
<ul>
${items}
</ul>
</body>
</html>
`;
}
