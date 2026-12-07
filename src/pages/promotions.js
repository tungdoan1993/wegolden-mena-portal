import { pageHero, sectionHead, dataTable, noteList, icon, button } from '../templates/components.js';
import { formatPromoText } from '../templates/promo-popup.js';
import { renderWinners } from '../winners/render.js';

/** Longer than the popup token list so amounts and leverage stay in order in Arabic and Farsi. */
const REBATE_TOKENS = ['5,000 USDT', '2,000', 'USD 30', '1:1000', '20%', '120'];

function rebateSection(ctx, p) {
  const text = (value) => formatPromoText(value, REBATE_TOKENS);
  return `
    <section class="section" id="usdt-cash-rebate">
      <div class="container">
        ${sectionHead({ title: text(p.rebateTitle), sub: text(p.rebateLead) })}
        ${noteList(p.rebatePoints.map(text))}
        ${button(text(p.rebateCta), ctx.config.links.clientArea, 'link', { arrow: true, external: true })}
      </div>
    </section>`;
}

function partitionPromos(ctx, p) {
  const copyFor = {
    goldflash: { title: p.goldTitle, lead: p.goldLead, points: p.goldPoints, termsLabel: p.genericTermsCta },
    bonus: { title: p.bonusTitle, lead: p.bonusLead, points: p.bonusPoints, termsLabel: p.bonusTermsCta, eligibility: true },
    bonus100: { title: p.bonus100Title, lead: p.bonus100Lead, points: p.bonus100Points, termsLabel: p.bonus100TermsCta, eligibility: true },
  };
  const cards = [];
  const extras = [];
  let showSwap = false;
  for (const promo of ctx.promos) {
    if (promo.id === 'freeswap') {
      showSwap = true;
      continue;
    }
    if (copyFor[promo.id]) cards.push({ id: promo.id, item: promo, ...copyFor[promo.id] });
    else extras.push(promo);
  }
  return { cards, extras, showSwap };
}

function extraPromoCards(extras) {
  if (!extras.length) return '';
  return extras
    .map(
      (item) => `
          <article class="card promo-detail__card" id="${item.id}">
            <div class="promo-card__top"><span class="tag">${item.tag}</span><span class="promo-card__value" dir="ltr">${item.value}</span></div>
            <h2>${item.title}</h2>
            <p>${item.body}</p>
          </article>`,
    )
    .join('');
}

export default {
  title: (t) => t.pages.promotions.title,
  render(ctx) {
    const p = ctx.t.pages.promotions;
    const { cards, extras, showSwap } = partitionPromos(ctx, p);
    return `
    ${pageHero(p, ctx)}

    ${renderWinners(ctx)}

    <section class="section">
      <div class="container">
        <div class="grid grid-2 promo-detail">
          ${cards
            .map(
              (x) => `
          <article class="card promo-detail__card" id="${x.id}">
            <div class="promo-card__top"><span class="tag">${x.item.tag}</span><span class="promo-card__value" dir="ltr">${x.item.value}</span></div>
            <h2>${x.title}</h2>
            <p>${x.lead}</p>
            ${noteList(x.points)}
            ${ctx.config.promoTerms[x.id] ? button(x.termsLabel || p.termsCta, ctx.config.promoTerms[x.id], 'link', { arrow: true, external: true }) : ''}
            ${x.eligibility ? `<p class="footnote">${p.eligibility}</p>` : ''}
          </article>`,
            )
            .join('')}${extraPromoCards(extras)}
        </div>
        <p class="footnote">${ctx.t.promos.note}</p>
      </div>
    </section>

    ${rebateSection(ctx, p)}
${showSwap ? `
    <section class="section section--alt" id="freeswap">
      <div class="container split">
        <div>
          ${sectionHead({ title: p.swapTitle, sub: p.swapLead })}
          ${noteList(p.swapNotes)}
          ${button(p.genericTermsCta || p.termsCta, ctx.config.promoTerms.freeswap, 'link', { arrow: true, external: true })}
        </div>
        ${dataTable(p.swapCols, p.swapRows, { highlightLast: true, label: p.swapTitle })}
      </div>
    </section>` : ''}

    <section class="section" id="savings">
      <div class="container">
        ${sectionHead({ title: p.savingsTitle, sub: p.savingsLead })}
        ${dataTable(p.savingsCols, p.savingsRows, { highlightLast: true, label: p.savingsTitle })}
        <p class="footnote">${p.savingsNote}</p>
      </div>
    </section>

    <section class="section" id="league">
      <div class="container">
        <article class="card promo-banner">
          <span class="icon-badge icon-badge--lg">${icon('trophy')}</span>
          <div>
            <span class="tag">${ctx.t.common.comingSoon}</span>
            <h2>${p.leagueTitle}</h2>
            <p>${p.leagueBody}</p>
          </div>
        </article>
      </div>
    </section>`;
  },
};
