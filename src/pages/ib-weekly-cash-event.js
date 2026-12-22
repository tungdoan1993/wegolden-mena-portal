import { escapeAttr, escapeHtml } from '../seo.js';
import { eventLogo, jarMark } from '../ib-weekly-event/brand.js';
import { ghTable } from '../ib-weekly-event/clocks.js';
import {
  applyTemplate,
  findWeek,
  formatMoney,
  formatRange,
  isStale,
  poolRemaining,
  share,
} from '../../public/assets/js/ib-weekly-event-logic.js';
import { mascot } from '../templates/components.js';

function eventMascot(ctx, pose, cls, { lazy = true, width = 130, sizes = '120px' } = {}) {
  return mascot(ctx, {
    pose,
    cls,
    decorative: true,
    lazy,
    priority: !lazy,
    width,
    sizes,
  });
}

/** 1200×628 season plate. Post and story crops repeat the same trophy and reward lines, so they stay off the page. */
const POSTER_ALT = {
  en: 'Partner League Season 1: a gold trophy and the weekly cash rewards for IBs.',
  ar: 'ملصق دوري الشركاء للموسم الأول: كأس ذهبية، ومكافآت نقدية أسبوعية لشركاء IB.',
  fa: 'بنر لیگ همکاران، فصل اول: جام طلایی و پاداش‌های نقدی هفتگی برای IBها.',
};

function seasonPoster(ctx) {
  const lang = ctx.lang;
  if (!POSTER_ALT[lang]) return '';
  const dir = ctx.asset('img/partner-league');
  const file = `pl-s1-banner-${lang}`;
  const srcset = `${dir}/${file}-600.webp 600w, ${dir}/${file}.webp 1200w`;
  const sizes = '(max-width: 859px) calc(100vw - 32px), 460px';
  return `<figure class="pl-poster">
      <picture style="display:block;width:100%;max-width:100%;margin:0">
        <source srcset="${srcset}" sizes="${sizes}" type="image/webp">
        <img src="${dir}/${file}.webp" srcset="${srcset}" sizes="${sizes}" alt="${escapeAttr(POSTER_ALT[lang])}" width="1200" height="628" decoding="async" style="display:block;width:100%;max-width:100%;height:auto">
      </picture>
    </figure>`;
}

function aliasNote(text) {
  const alias = 'WG-7K3P';
  return String(text)
    .split(alias)
    .map((part) => escapeHtml(part))
    .join(`<bdi dir="ltr">${alias}</bdi>`);
}

function clock(prefix, labels) {
  const unit = (key, label) =>
    `<span class="ib-clock__unit"><b data-${prefix}${key} dir="ltr">—</b><small>${escapeHtml(label)}</small></span>`;
  return `<div class="ib-clock">${unit('dd', labels.days)}${unit('hh', labels.hours)}${unit('mm', labels.minutes)}${unit('ss', labels.seconds)}</div>`;
}

const LTR_SLOTS = new Set(['remaining', 'total', 'amount', 'alias', 'gh', 'reserve']);

/** Same slot rules as the event script, so the first paint matches the hydrated fund figures. */
function fillHtml(template, vars) {
  return String(template ?? '')
    .split(/(\{\w+\})/g)
    .map((chunk) => {
      const slot = chunk.match(/^\{(\w+)\}$/);
      if (!slot) return escapeHtml(chunk);
      const value = vars[slot[1]] == null ? '' : String(vars[slot[1]]);
      if (!value) return '';
      return LTR_SLOTS.has(slot[1]) ? `<bdi dir="ltr">${escapeHtml(value)}</bdi>` : escapeHtml(value);
    })
    .join('');
}

function bucketCards(p, data) {
  const buckets = Array.isArray(data?.buckets) ? data.buckets : [];
  return buckets
    .map((bucket) => {
      const name = p.buckets?.[bucket.id] || bucket.id;
      const width = `${Math.round(share(bucket.remaining, bucket.total) * 1000) / 10}%`;
      return `<article class="ib-bucket"><h3 class="ib-bucket__name">${escapeHtml(name)}</h3><p class="ib-bucket__value">${fillHtml(p.bucketOf, { remaining: formatMoney(bucket.remaining), total: formatMoney(bucket.total) })}</p><div class="ib-bucket__track"><span class="ib-bucket__fill" style="width: ${width}"></span></div></article>`;
    })
    .join('');
}

function scheduleItems(p, data, lang) {
  const weeks = Array.isArray(data?.weeks) ? data.weeks : [];
  return weeks
    .map((week) => {
      const buckets = week.buckets || [];
      const gh = buckets.find((item) => item.id === 'golden_hour');
      const reserve = buckets.find((item) => item.id === 'reserve');
      const funds =
        gh && reserve && p.cycleFunds
          ? `<span class="ib-week__funds">${fillHtml(p.cycleFunds, { gh: formatMoney(gh.total), reserve: formatMoney(reserve.total) })}</span>`
          : '';
      return `<li class="ib-week"><span class="ib-week__n">${escapeHtml(applyTemplate(p.weekOf, { n: week.number, total: weeks.length }))}</span><span class="ib-week__when">${escapeHtml(formatRange(week.start, week.end, lang))}</span>${funds}</li>`;
    })
    .join('');
}

function tiers(p, show) {
  if (!show) return `<p>${escapeHtml(p.amountsHidden)}</p>`;
    const golden = /golden hour|الساعة الذهبية|ساعت طلایی/i;
    const table = ghTable(p.ghMarkets);
    return `
    <p>${escapeHtml(p.tiersIntro)}</p>
    <ul class="ib-tiers">${p.tiers.map((item) => `<li class="card ib-tier"><h3>${escapeHtml(item.title)}</h3>${golden.test(item.title) ? table : ''}<p>${escapeHtml(item.body)}</p></li>`).join('')}</ul>`;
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
    };
    const cfgJson = JSON.stringify(cfg).replace(/</g, '\\u003c');
    const review = p.reviewNote ? `<p class="ib-notice" role="note">${escapeHtml(p.reviewNote)}</p>` : '';
    const poster = seasonPoster(ctx);
    const data = ctx.eventData;
    const now = ctx.now instanceof Date ? ctx.now : new Date();
    const stale = data ? isStale(data.generated_at || data.updated_at, now) : false;
    const found = data ? findWeek(data.weeks, now) : { week: null };
    const weekLabel = found.week
      ? applyTemplate(p.weekOf, { n: found.week.number, total: (data.weeks || []).length || 4 })
      : p.loading;
    const remaining = data ? poolRemaining(data.buckets) : null;
    const remainingText = remaining == null ? '—' : formatMoney(remaining);
    const totalText = data ? formatMoney(data.pool_total) : '';
    const liquid = data ? `${Math.round(share(remaining, data.pool_total) * 1000) / 10}%` : '0%';
    return `
    <div data-ib-root>
      <p class="ib-sample" data-sample role="status"${data?.is_sample ? '' : ' hidden'}>${escapeHtml(p.sample)}</p>
      ${review}
      <p class="ib-notice" data-delayed role="status"${stale ? '' : ' hidden'}>${escapeHtml(p.delayed)}</p>
      <p class="ib-notice ib-notice--error" data-error role="alert" hidden>${escapeHtml(p.error)}</p>

      <section class="ib-hero">
        <div class="container ib-hero__grid">
          <div class="ib-hero__copy">
            ${eventLogo(ctx)}
            <p class="eyebrow">${escapeHtml(ctx.t.meta.siteName)}</p>
            <h1>${escapeHtml(p.title)}</h1>
            <p class="ib-motto">${escapeHtml(p.motto)}</p>
            <p class="lead">${escapeHtml(p.lead)}</p>
            <p class="ib-chip" data-week>${escapeHtml(weekLabel)}</p>
            <div class="btn-row ib-cta">
              <a class="btn btn-primary" href="https://wegolden.com/ib/" target="_blank" rel="noopener">${escapeHtml(p.cta)}</a>
              <a class="btn btn-outline" href="${ctx.termsHref}">${escapeHtml(p.termsCta)}</a>
            </div>
          </div>
          <div class="ib-hero__visual">
            ${poster}
            <div class="ib-fund">
              <div class="ib-fund__copy">
                <p class="ib-jar__kicker">${escapeHtml(p.remainingLabel)}</p>
                <p class="ib-jar__value" data-remaining dir="ltr">${escapeHtml(remainingText)}</p>
                <p class="ib-jar__of" data-of>${data ? fillHtml(p.ofTotal, { remaining: remainingText, total: totalText }) : ''}</p>
              </div>
              <div class="ib-hero__stage">
                <div class="ib-jar">
                  <div class="ib-tank__neck" aria-hidden="true"></div>
                  <div class="ib-tank" data-meter role="meter" aria-valuemin="0" aria-valuemax="1000" aria-valuenow="1000" aria-label="${escapeAttr(p.remainingLabel)}">
                    <div class="ib-tank__liquid" data-liquid style="height: ${liquid}"></div>
                    ${jarMark(ctx)}
                  </div>
                </div>
                ${eventMascot(ctx, 'celebrating', 'ib-hero__mascot', { lazy: false, width: 160, sizes: '(max-width: 859px) 80px, 120px' })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="section section--tight" aria-labelledby="ib-buckets-title">
        <div class="container">
          <h2 id="ib-buckets-title" class="section-title">${escapeHtml(p.bucketsTitle)}</h2>
          <div class="ib-buckets" data-buckets>${bucketCards(p, data)}</div>
        </div>
      </section>

      <section class="section section--alt section--tight" aria-labelledby="ib-clocks-title">
        <div class="container">
          <h2 id="ib-clocks-title" class="sr-only">${escapeHtml(p.clocksTitle)}</h2>
          <div class="ib-clocks">
            <article class="card ib-clock-card ib-clock-card--gh">
              <div class="ib-blockhead">
                ${eventMascot(ctx, 'starEyes', 'ib-pose', { sizes: '88px' })}
                <h3>${escapeHtml(p.ghTitle)}</h3>
              </div>
              <p class="ib-count__label" data-gh-label>${escapeHtml(p.loading)}</p>
              <div data-gh-clock>${clock('g', p)}</div>
              <p class="footnote" data-gh-dubai></p>
              <p class="footnote" data-gh-tehran hidden></p>
              <p class="footnote" data-gh-local></p>
              ${ghTable(p.ghMarkets)}
              <p class="footnote">${escapeHtml(p.ghNote)}</p>
            </article>
            <article class="card ib-clock-card">
              <h3>${escapeHtml(p.weekTitle)}</h3>
              <p class="ib-count__label" data-week-label>${escapeHtml(p.loading)}</p>
              <div data-week-clock>${clock('', p)}</div>
              <p class="footnote" data-week-dubai></p>
              <p class="footnote" data-week-tehran hidden></p>
              <p class="footnote" data-week-local></p>
            </article>
          </div>
        </div>
      </section>

      <section class="section section--tight" aria-labelledby="ib-tiers-title">
        <div class="container">
          <div class="ib-blockhead">
            ${eventMascot(ctx, 'standing', 'ib-pose', { sizes: '88px' })}
            <h2 id="ib-tiers-title" class="section-title">${escapeHtml(p.tiersTitle)}</h2>
          </div>
          ${tiers(p, show)}
        </div>
      </section>

      <section class="section section--alt section--tight" aria-labelledby="ib-pay-title">
        <div class="container">
          <article class="ib-pay">
            <h2 id="ib-pay-title">${escapeHtml(p.payTitle)}</h2>
            <p>${escapeHtml(p.payBody)}</p>
          </article>
        </div>
      </section>

      <section class="section section--tight" aria-labelledby="ib-qualify-title">
        <div class="container ib-rules">
          <h2 id="ib-qualify-title">${escapeHtml(p.qualifyTitle)}</h2>
          <p>${escapeHtml(p.qualifyBody)}</p>
          <ul class="note-list">${(p.qualifyBullets || []).map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
          <p class="ib-rules__lead">${escapeHtml(p.excludedLead)}</p>
          <ul class="note-list">${(p.excludedBullets || []).map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
        </div>
      </section>

      <section class="section section--alt section--tight" aria-labelledby="ib-schedule-title">
        <div class="container">
          <h2 id="ib-schedule-title" class="section-title">${escapeHtml(p.scheduleTitle)}</h2>
          <ol class="ib-schedule" data-schedule>${scheduleItems(p, data, ctx.lang)}</ol>
          <p class="footnote">${escapeHtml(p.updated)} <time data-updated dir="ltr">—</time> <span>${escapeHtml(p.zone)}</span></p>
          <p class="footnote">${escapeHtml(p.refresh)}</p>
        </div>
      </section>

      <section class="section section--tight" aria-labelledby="ib-ticker-title">
        <div class="container">
          <h2 id="ib-ticker-title" class="section-title">${escapeHtml(p.tickerTitle)}</h2>
          <p class="section-sub">${aliasNote(p.tickerNote)}</p>
          <div class="ib-marquee" data-ticker><p>${escapeHtml(p.loading)}</p></div>
        </div>
      </section>

      <section class="section section--alt section--tight">
        <div class="container ib-notes">
          <p>${escapeHtml(p.dashboardNote)}</p>
          <p><strong>${escapeHtml(p.perTc)}</strong> <a class="ib-terms-link" href="${ctx.termsHref}">${escapeHtml(p.termsCta)}</a></p>
          <p class="risk">${escapeHtml(p.risk)}</p>
          <p class="ib-tags"><bdi dir="ltr">${escapeHtml(p.hashtags)}</bdi></p>
          <p><a href="${ctx.config.siteUrl}/">${escapeHtml(p.siteLabel)}</a></p>
        </div>
      </section>
      <noscript><p class="ib-notice ib-notice--error">${escapeHtml(p.noscript)}</p></noscript>
    </div>
    <script type="application/json" id="ib-weekly-config">${cfgJson}</script>`;
  },
};
