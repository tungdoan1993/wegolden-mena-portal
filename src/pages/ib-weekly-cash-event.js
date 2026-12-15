import { escapeAttr, escapeHtml } from '../seo.js';
import { eventLogo, jarMark } from '../ib-weekly-event/brand.js';
import { ghTable } from '../ib-weekly-event/clocks.js';
import { announceMonday, formatAnnounceDate } from '../../public/assets/js/ib-weekly-event-logic.js';
import { PAYOUT_STEPS } from '../ib-weekly-event/payout-steps.js';
import { mascot } from '../templates/components.js';

function eventMascot(ctx) {
  return mascot(ctx, {
    pose: 'celebrating',
    cls: 'ib-hero__mascot',
    decorative: true,
    lazy: false,
    priority: true,
    width: 120,
    sizes: '(max-width: 859px) 88px, 120px',
  });
}

const AR_HERO_ALT = 'لافتة دوري الشركاء – الموسم الأول من WeGolden: كأس ذهبية على خلفية رخامية، مع مكافآت نقدية أسبوعية لشركاء IB، والساعة الذهبية، وجوائز أفضل 3 كل أسبوع.';
const AR_POST_ALT = 'منشور دوري الشركاء – الموسم الأول من WeGolden: كأس ذهبية وتفاصيل المكافآت الأسبوعية لشركاء IB، مع تنبيه بأن التداول ينطوي على مخاطر عالية.';

function arCampaignPicture(ctx, kind) {
  const dir = ctx.asset('img/partner-league');
  const hero = kind === 'hero';
  const file = hero ? 'pl-s1-hero-ar' : 'pl-s1-post-ar';
  const small = hero ? 600 : 540;
  const large = hero ? 1200 : 1080;
  const height = hero ? 628 : 1350;
  const sizes = hero ? '(max-width: 859px) 100vw, 420px' : '280px';
  const srcset = `${dir}/${file}-${small}.webp ${small}w, ${dir}/${file}.webp ${large}w`;
  const alt = escapeAttr(hero ? AR_HERO_ALT : AR_POST_ALT);
  const loading = hero ? ' fetchpriority="high"' : ' loading="lazy"';
  return `<picture class="${hero ? 'pl-s1-hero' : 'pl-s1-post'}">
    <source srcset="${srcset}" sizes="${sizes}" type="image/webp">
    <img src="${dir}/${file}.webp" srcset="${srcset}" sizes="${sizes}" alt="${alt}" width="${large}" height="${height}" decoding="async"${loading}>
  </picture>`;
}

function winnersEmptyText(ctx) {
  const copy = ctx.t.pages['ib-weekly-cash-event'];
  const weeks = ctx.eventData?.weeks || [];
  const first = weeks.find((week) => week.number === 1) || weeks[0];
  const when = announceMonday(first?.end);
  const date = formatAnnounceDate(when, ctx.lang);
  const n = ctx.lang === 'fa' ? new Intl.NumberFormat('en-US', { numberingSystem: 'arabext' }).format(1) : '1';
  return String(copy.winnersEmpty).replace('{n}', n).replace('{date}', date);
}

/** EN uses the word LIVE. AR and FA keep the approved nav strings. */
function livePill(ctx) {
  const word = ctx.lang === 'en' ? 'LIVE' : ctx.t.nav.partnerLeagueLive;
  return `<p class="live-pill live-pill--lg"><span class="live-pill__dot" aria-hidden="true"></span><span class="live-pill__word">${escapeHtml(word)}</span></p>`;
}

function payoutSteps(ctx) {
  const steps = PAYOUT_STEPS[ctx.lang] || PAYOUT_STEPS.en;
  const title = ctx.t.pages['ib-weekly-cash-event'].payTitle;
  const list = `<h2 id="pl-payout-steps-title" class="section-title">${escapeHtml(title)}</h2>
          <ol class="steps" id="pl-payout-steps">
            ${steps.map((step) => `<li class="card step"><h3>${escapeHtml(step)}</h3></li>`).join('')}
          </ol>`;
  if (ctx.lang !== 'ar') {
    return `<section class="section section--tight" aria-labelledby="pl-payout-steps-title">
        <div class="container">
          ${list}
        </div>
      </section>`;
  }
  return `<section class="section section--tight" aria-labelledby="pl-payout-steps-title">
        <div class="container">
          <div class="pl-s1-follow">
            <div>
          ${list}
            </div>
            ${arCampaignPicture(ctx, 'post')}
          </div>
        </div>
      </section>`;
}

function rewardCards(p, show) {
  if (!show) return `<p>${escapeHtml(p.amountsHidden)}</p>`;
  const items = (p.tiers || [])
    .map(
      (item) => `<li class="pl-card"><h3>${escapeHtml(item.title)}</h3><p class="pl-card__figure">${escapeHtml(item.figure || '')}</p><p>${escapeHtml(item.summary || '')}</p></li>`,
    )
    .join('');
  return `<ul class="pl-cards">${items}</ul>`;
}

/** Full rules that used to sit in the open page. Wording is unchanged. */
function rulesBody(p, show, termsHref) {
  const golden = /golden hour|الساعة الذهبية|ساعت طلایی/i;
  const tiers = show
    ? `<section><h3>${escapeHtml(p.tiersTitle)}</h3><p>${escapeHtml(p.tiersIntro)}</p>${(p.tiers || [])
        .map((item) => {
          const clocks = golden.test(item.title) ? `${ghTable(p.ghMarkets)}<p>${escapeHtml(p.ghNote)}</p>` : '';
          return `<h4>${escapeHtml(item.title)}</h4><p>${escapeHtml(item.body)}</p>${clocks}`;
        })
        .join('')}</section>`
    : `<p>${escapeHtml(p.amountsHidden)}</p>`;
  const list = (items) => `<ul class="note-list">${(items || []).map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
  return `${tiers}
    <section>
      <h3>${escapeHtml(p.qualifyTitle)}</h3>
      <p>${escapeHtml(p.qualifyBody)}</p>
      ${list(p.qualifyBullets)}
      <p>${escapeHtml(p.excludedLead)}</p>
      ${list(p.excludedBullets)}
    </section>
    <section>
      <h3>${escapeHtml(p.payTitle)}</h3>
      <p>${escapeHtml(p.payBody)}</p>
    </section>
    <p>${escapeHtml(p.dashboardNote)}</p>
    <p><a class="ib-terms-link" href="${termsHref}">${escapeHtml(p.termsCta)}</a></p>`;
}

/** Public event page. Not in the nav, sitemap, or hreflang cluster. */
export default {
  scripts: [{ src: 'js/ib-weekly-event.js', module: true }],
  title: (t) => t.pages['ib-weekly-cash-event'].title,
  render(ctx) {
    const p = ctx.t.pages['ib-weekly-cash-event'];
    const show = ctx.config.showRewardAmountsPublic === true;
    const cfg = {
      lang: ctx.lang,
      dataUrl: '/data/ib-weekly-event/current.json',
      weekOf: p.weekOf,
      weekCount: 4,
      ofTotal: p.ofTotal,
      bucketOf: p.bucketOf,
      buckets: p.buckets,
      kinds: p.kinds,
      tickerItem: p.tickerItem,
      ago: p.ago,
      tickerEmpty: p.tickerEmpty,
      ghLive: p.ghLive,
      ghOpens: p.ghOpens,
      weekCloses: p.weekCloses,
      weekClosed: p.weekClosed,
      weekUpcoming: p.weekUpcoming,
      dubaiTime: p.dubaiTime,
      localTime: p.localTime,
      tehranTime: p.tehranTime,
      cycleFunds: p.cycleFunds,
      winnersEmpty: winnersEmptyText(ctx),
      winnersRank: p.winnersRank,
      countries: p.countries,
    };
    const cfgJson = JSON.stringify(cfg).replace(/</g, '\\u003c');
    const review = p.reviewNote ? `<p class="ib-notice" role="note">${escapeHtml(p.reviewNote)}</p>` : '';
    const art = ctx.lang === 'ar' ? arCampaignPicture(ctx, 'hero') : eventMascot(ctx);
    return `
    <div data-ib-root>
      ${ctx.drafts ? `<p class="ib-sample" data-sample role="status"${ctx.eventData?.is_sample ? '' : ' hidden'}>${escapeHtml(p.sample)}</p>` : ''}
      ${review}
      <p class="ib-notice" data-delayed role="status" hidden>${escapeHtml(p.delayed)}</p>
      <p class="ib-notice ib-notice--error" data-error role="alert" hidden>${escapeHtml(p.error)}</p>

      <section class="pl-hero">
        <div class="container">
        <div class="pl-hero__card">
        <div class="pl-hero__grid">
          <div class="pl-hero__copy">
            ${eventLogo(ctx)}
            <div class="pl-name">
              <p class="pl-season">${escapeHtml(p.title)}</p>
              ${livePill(ctx)}
            </div>
            <h1>${escapeHtml(p.motto)}</h1>
            <p class="pl-prize"><span class="pl-prize__amount">${escapeHtml(p.prizeAmount)}</span> <span class="pl-prize__span">${escapeHtml(p.prizeSpan)}</span></p>
            <p class="pl-meta">${escapeHtml(p.heroWhen)}</p>
            <p class="pl-meta">${escapeHtml(p.heroWhere)}</p>
            <div class="pl-cta">
              <a class="btn btn-primary" href="https://wegolden.com/ib/" target="_blank" rel="noopener">${escapeHtml(p.cta)}</a>
            </div>
          </div>
          ${art ? `<div class="pl-hero__art">${art}</div>` : ''}
        </div>
        </div>
        </div>
      </section>

      <section class="section section--tight" aria-labelledby="pl-rewards-title">
        <div class="container">
          <h2 id="pl-rewards-title" class="section-title">${escapeHtml(p.tiersTitle)}</h2>
          ${rewardCards(p, show)}
        </div>
      </section>

      <section class="section section--tight" aria-labelledby="ib-schedule-title">
        <div class="container">
          <h2 id="ib-schedule-title" class="section-title">${escapeHtml(p.scheduleTitle)}</h2>
          <ol class="ib-schedule" data-schedule></ol>
        </div>
      </section>

      <section class="section section--tight" aria-labelledby="ib-buckets-title">
        <div class="container">
          <h2 id="ib-buckets-title" class="section-title">${escapeHtml(p.bucketsTitle)}</h2>
          <p class="pl-week" data-week>${escapeHtml(p.loading)}</p>
          <div class="pl-fund">
            <div class="pl-fund__head">
              <div class="pl-fund__figure">
                <div class="pl-fund__row">
                  <div>
                    <p class="ib-jar__kicker">${escapeHtml(p.remainingLabel)}</p>
                    <p class="ib-jar__value" data-remaining dir="ltr">—</p>
                    <p class="ib-jar__of" data-of></p>
                  </div>
                  ${jarMark(ctx)}
                </div>
                <div class="pl-meter" data-meter role="meter" aria-valuemin="0" aria-valuemax="1000" aria-valuenow="1000" aria-label="${escapeAttr(p.remainingLabel)}">
                  <span class="pl-meter__fill" data-liquid></span>
                </div>
              </div>
            </div>
            <div class="ib-buckets" data-buckets></div>
          </div>
          <h2 id="ib-winners-title" class="section-title pl-ticker-title">${escapeHtml(p.winnersTitle)}</h2>
          <div class="pl-winners" data-winners>
            <p class="pl-winners__empty">${escapeHtml(winnersEmptyText(ctx))}</p>
          </div>
          <p class="footnote">${escapeHtml(p.updated)} <time data-updated dir="ltr">—</time> <span>${escapeHtml(p.zone)}</span></p>
          <p class="footnote">${escapeHtml(p.refresh)}</p>
        </div>
      </section>

      ${payoutSteps(ctx)}

      <section class="section section--tight">
        <div class="container">
          <details class="pl-rules">
            <summary>${escapeHtml(p.rulesTitle)}</summary>
            <div class="pl-rules__body">
              ${rulesBody(p, show, ctx.termsHref)}
            </div>
          </details>
          <p class="pl-tc"><strong>${escapeHtml(p.perTc)}</strong> <a class="ib-terms-link" href="${ctx.termsHref}">${escapeHtml(p.termsCta)}</a></p>
        </div>
      </section>

      <section class="section section--tight">
        <div class="container">
          <div class="ib-notes">
            <p class="risk">${escapeHtml(p.risk)}</p>
            <p class="ib-tags"><bdi dir="ltr">${escapeHtml(p.hashtags)}</bdi></p>
            <p><a href="${ctx.config.siteUrl}/">${escapeHtml(p.siteLabel)}</a></p>
          </div>
        </div>
      </section>
      <noscript><p class="ib-notice ib-notice--error">${escapeHtml(p.noscript)}</p></noscript>
    </div>
    <script type="application/json" id="ib-weekly-config">${cfgJson}</script>`;
  },
};
