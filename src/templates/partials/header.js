import { escapeHtml } from '../../seo.js';
import { OFFERS, MAIN_OFFER, offerHref, offerNavLabel } from '../../promotions/offers.js';
import { icon } from '../components.js';
import { officialTelegramUrl } from '../../telegram.js';

const NAV = ['index', 'guides', 'blog', 'promotions', 'partners', 'about', 'activities'];

const LOGO_WIDTHS = [440, 600, 1200];

export function brand(ctx, { lazy = false } = {}) {
  const extra = lazy ? ' loading="lazy" decoding="async"' : ' decoding="async"';
  const png = (width) => ctx.asset(`img/logo/wegolden-tm-logo-white-${width}w.png`);
  const webp = (width) => ctx.asset(`img/logo/wegolden-tm-logo-white-${width}w.webp`);
  const pngSet = LOGO_WIDTHS.map((width) => `${png(width)} ${width}w`).join(', ');
  const webpSet = LOGO_WIDTHS.map((width) => `${webp(width)} ${width}w`).join(', ');
  const sizes = lazy
    ? '160px'
    : '(max-width: 600px) 110px, (max-width: 1023px) 110px, (max-width: 1279px) 100px, (max-width: 1479px) 115px, 130px';
  return `
    <a class="brand" href="${ctx.href('index')}" aria-label="WeGolden">
      <picture>
        <source srcset="${webpSet}" sizes="${sizes}" type="image/webp">
        <img src="${png(600)}" srcset="${pngSet}" sizes="${sizes}" alt="WeGolden" width="440" height="195"${extra}>
      </picture>
    </a>`;
}

function languageSwitch(ctx) {
  return `
    <nav class="lang-switch" aria-label="${ctx.t.common.language}">
      ${icon('globe')}
      ${ctx.languages
        .map(
          (l) =>
            `<a href="${ctx.altLang(l.code)}" hreflang="${l.code}" lang="${l.code}" data-lang="${l.code}"${
              l.code === ctx.lang ? ' aria-current="true"' : ''
            }>${l.label}</a>`,
        )
        .join('')}
    </nav>`;
}

function bdiLatin(text) {
  return escapeHtml(text).replace(/[A-Za-z0-9][A-Za-z0-9 .%+/-]*/g, (word) => `<bdi dir="ltr">${word}</bdi>`);
}

function hqProgrammeUrl(config, lang, path) {
  const locale = config.hqLocales?.[lang] ?? '';
  const prefix = locale ? `/${locale}` : '';
  return `${config.links.mainSite}${prefix}/${path}/`;
}

function promoMenu(ctx) {
  const { t, config, lang } = ctx;
  const event = t.pages['ib-weekly-cash-event'];
  const traders = OFFERS.map((offer) => [offer.slug, offerNavLabel(t, offer)]);
  const labels = {
    'welcome-ib-reward': t.nav.welcomeIb,
    'ib-power-rewards': t.nav.powerRewards,
  };
  const external = (programme) => {
    const href = hqProgrammeUrl(config, lang, programme.path);
    const label = labels[programme.id] || programme.id;
    return `<a class="nav-drop__out" href="${href}" target="_blank" rel="noopener">${bdiLatin(label)}${icon('arrow').replace('<svg ', '<svg style="display:inline-block;vertical-align:middle" ')}<span class="sr-only"> ${escapeHtml(t.nav.opensNewTab)}</span></a>`;
  };
  const list = (items) => `<ul class="nav-drop__list" style="display:block">${items}</ul>`;
  const onLeague = ctx.page === 'ib-weekly-cash-event' || ctx.page === 'ib-weekly-cash-event-terms';
  const onOffer = String(ctx.page || '').startsWith('promotions/');
  const here = onOffer ? ' aria-current="page"' : '';
  const liveWord = lang === 'en' ? '<bdi dir="ltr">LIVE</bdi>' : escapeHtml(t.nav.partnerLeagueLive);
  const livePill = `<span class="live-pill live-pill--sm"><span class="live-pill__dot" aria-hidden="true"></span><span class="live-pill__word">${liveWord}</span></span>`;
  return `<li class="nav-drop" data-nav-drop>
    <button type="button" class="nav-drop__link" style="background:transparent;border:0" aria-expanded="false" aria-controls="promo-menu"${here}>${t.nav.promotions}</button>
    <button type="button" class="nav-drop__btn" hidden data-nav-drop-btn aria-expanded="false" aria-controls="promo-menu">
      <span class="sr-only">${escapeHtml(t.nav.promoMenu)}</span>${icon('arrow')}
    </button>
    <div class="nav-drop__panel" id="promo-menu" data-nav-drop-panel style="position:absolute">
      <div class="nav-drop__group">
        <p class="nav-drop__label">${escapeHtml(t.nav.menuTraders)}</p>
        ${list(
          traders
            .map(([id, label]) => {
              const current = ctx.page === `promotions/${id}` ? ' aria-current="page"' : '';
              return `<li><a href="${offerHref(ctx, id)}"${current}>${escapeHtml(label)}</a></li>`;
            })
            .join(''),
        )}
      </div>
      <div class="nav-drop__group">
        <p class="nav-drop__label">${escapeHtml(t.nav.menuIb)}</p>
        ${list(
          `<li><a class="nav-drop__live" href="${ctx.eventHref}"${onLeague ? ' aria-current="page"' : ''}>${escapeHtml(event.title)}${livePill}</a></li>${(config.ibProgrammes || [])
            .map((programme) => `<li>${external(programme)}</li>`)
            .join('')}`,
        )}
      </div>
    </div>
  </li>`;
}

function navItem(ctx, p) {
  const current = p === ctx.page || (p === 'blog' && (ctx.isArticle || ctx.t.blog.items.some((i) => i.slug === ctx.page)));
  if (p === 'promotions') return promoMenu(ctx);
  return `<li><a href="${ctx.href(p)}"${current ? ' aria-current="page"' : ''}>${ctx.t.nav[p]}</a></li>`;
}

export function header(ctx) {
  const { t, page, config, lang } = ctx;
  const telegram = officialTelegramUrl(config, lang);
  return `
  <aside class="topbar" aria-label="${escapeHtml(t.nav.promotions)}">
    <div class="container topbar__inner">
      <span>${ctx.topbarText}</span>
      <a href="${offerHref(ctx, MAIN_OFFER)}">${t.topbar.cta}</a>
    </div>
  </aside>

  <div class="utility">
    <div class="container utility__inner">
      <span class="utility__region">${t.utility.region}</span>
      <div class="utility__links">
        <a class="utility__telegram" href="${telegram}" target="_blank" rel="noopener">${icon('telegram')}<span class="utility__telegram-label">${t.utility.telegram}</span></a>
        <a href="mailto:${config.contact.support}">${icon('mail')}${t.utility.email}</a>
        ${languageSwitch(ctx)}
      </div>
    </div>
  </div>

  <header class="site-header" data-header>
    <div class="container site-header__inner">
      ${brand(ctx)}
      <div class="site-header__tools">
        <a class="header-telegram" href="${telegram}" target="_blank" rel="noopener noreferrer">
          ${icon('telegram')}<span class="sr-only">${t.utility.telegram}</span>
        </a>
        <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="main-nav" data-nav-toggle>
          ${icon('menu')}<span class="sr-only">${t.common.menu}</span>
        </button>
      </div>
      <nav class="main-nav" id="main-nav" data-nav aria-label="${t.common.menu}">
        <ul>
          ${NAV.map((p) => navItem(ctx, p)).join('')}
        </ul>
        <div class="main-nav__actions">
          <a class="btn btn-telegram main-nav__telegram" href="${telegram}" target="_blank" rel="noopener noreferrer">${icon('telegram')}${t.utility.telegram}</a>
          <a class="btn btn-ghost btn-partner" href="${ctx.href('partner-area')}"${page === 'partner-area' ? ' aria-current="page"' : ''}>${icon('shield')}${t.nav.partnerArea}</a>
          <a class="btn btn-ghost" href="${config.links.clientArea}" target="_blank" rel="noopener">${t.nav.login}</a>
          <a class="btn btn-primary" href="${config.links.openAccount}" target="_blank" rel="noopener">${t.nav.openAccount}</a>
        </div>
      </nav>
    </div>
  </header>`;
}
