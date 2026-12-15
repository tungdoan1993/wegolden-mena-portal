import { icon } from '../components.js';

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

function navItem(ctx, p) {
  const current = p === ctx.page || (p === 'blog' && (ctx.isArticle || ctx.t.blog.items.some((i) => i.slug === ctx.page)));
  if (p !== 'promotions') {
    return `<li><a href="${ctx.href(p)}"${current ? ' aria-current="page"' : ''}>${ctx.t.nav[p]}</a></li>`;
  }
  const onLeague = ctx.page === 'ib-weekly-cash-event' || ctx.page === 'ib-weekly-cash-event-terms';
  return `<li class="nav-promo">
    <a class="nav-promo__link" href="${ctx.href(p)}"${current ? ' aria-current="page"' : ''}>${ctx.t.nav[p]}<span class="live-dot" aria-hidden="true"></span><span class="sr-only"> ${ctx.t.nav.partnerLeagueLive}</span></a>
    <a class="nav-promo__sub" href="${ctx.eventHref}"${onLeague ? ' aria-current="page"' : ''}>${ctx.t.nav.partnerLeague}<span class="live-dot" aria-hidden="true"></span></a>
  </li>`;
}

export function header(ctx) {
  const { t, page, config, lang } = ctx;
  const telegram = (config.links.social[lang] || config.links.social[config.defaultLanguage]).telegram;
  return `
  <div class="topbar">
    <div class="container topbar__inner">
      <span>${ctx.topbarText}</span>
      <a href="${ctx.href('promotions')}">${t.topbar.cta}</a>
    </div>
  </div>

  <div class="utility">
    <div class="container utility__inner">
      <span class="utility__region">${t.utility.region}</span>
      <div class="utility__links">
        <a href="${telegram}" target="_blank" rel="noopener">${icon('telegram')}${t.utility.telegram}</a>
        <a href="mailto:${config.contact.support}">${icon('mail')}${t.utility.email}</a>
        ${languageSwitch(ctx)}
      </div>
    </div>
  </div>

  <header class="site-header" data-header>
    <div class="container site-header__inner">
      ${brand(ctx)}
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="main-nav" data-nav-toggle>
        ${icon('menu')}<span class="sr-only">${t.common.menu}</span>
      </button>
      <nav class="main-nav" id="main-nav" data-nav aria-label="${t.common.menu}">
        <ul>
          ${NAV.map((p) => navItem(ctx, p)).join('')}
        </ul>
        <div class="main-nav__actions">
          <a class="btn btn-ghost btn-partner" href="${ctx.href('partner-area')}"${page === 'partner-area' ? ' aria-current="page"' : ''}>${icon('shield')}${t.nav.partnerArea}</a>
          <a class="btn btn-ghost" href="${config.links.clientArea}" target="_blank" rel="noopener">${t.nav.login}</a>
          <a class="btn btn-primary" href="${config.links.openAccount}" target="_blank" rel="noopener">${t.nav.openAccount}</a>
        </div>
      </nav>
    </div>
  </header>`;
}
