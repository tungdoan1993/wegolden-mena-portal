import { header } from './partials/header.js';
import { footer } from './partials/footer.js';
import { promoStrip } from './components.js';
import { renderPromoPopup } from './promo-popup.js';
import { telegramFloat } from './telegram-float.js';
import {
  OG_LOCALE,
  coverAlt,
  decodeAttr,
  documentTitle,
  escapeAttr,
  escapeHtml,
  isArticlePage,
  jsonLdScript,
  pageDescription,
  securityMeta,
  structuredData,
} from '../seo.js';

const NO_PROMO_STRIP = ['promotions', 'partner-area', 'ib-weekly-cash-event', 'ib-weekly-cash-event-terms'];

const FONTS = {
  en: 'family=Poppins:wght@600;700;800&family=Inter:wght@400;500;600;700',
  ar: 'family=Cairo:wght@400;500;600;700;800&family=Poppins:wght@600;700;800',
  fa: 'family=Vazirmatn:wght@400;500;600;700;800&family=Poppins:wght@600;700;800',
};

/** Arabic/Farsi pages use one variable file for the body weights that paint the hero. */
const FONT_PRELOAD = {
  ar: 'https://fonts.gstatic.com/s/cairo/v31/SLXVc1nY6HkvangtZmpQdkhzfH5lkSscQyyS4J0.woff2',
  fa: 'https://fonts.gstatic.com/s/vazirmatn/v16/Dxxo8j6PP2D_kU2muijlGMWWMmk.woff2',
};

/**
 * Full HTML document shell shared by every page and language.
 * Markdown articles may pass pre-escaped head fields on ctx
 * (documentTitle, ogTitle, metaDescription, twitterDescription, ogImage,
 * ogImageWidth, ogImageHeight, ogImageAlt, ogImageType, altLanguages, xDefault, isArticle).
 */
export function layout({ ctx, title, body, scripts = [], noindex = false }) {
  const { t, lang, page, config } = ctx;
  const isArticle = isArticlePage(ctx);
  const canonical = ctx.canonical || `${config.siteUrl}/${lang}/${page}.html`;
  const rawDescription = ctx.metaDescription ? decodeAttr(ctx.metaDescription) : pageDescription(t, page);
  const description = ctx.metaDescription ?? escapeAttr(rawDescription);
  const plainTitle = stripPlain(title);
  const pageTitle = ctx.documentTitle ?? escapeHtml(documentTitle(t, page, plainTitle, isArticle));
  const ogTitle = ctx.ogTitle ?? (isArticle ? escapeAttr(plainTitle) : pageTitle);
  const twitterDescription = ctx.twitterDescription ?? description;
  const cover = `${config.siteUrl}${config.ogImage.path}`;
  const ogImage = ctx.ogImage ?? cover;
  const usingCover = ogImage === cover;
  const imageWidth = ctx.ogImageWidth ?? (usingCover ? config.ogImage.width : null);
  const imageHeight = ctx.ogImageHeight ?? (usingCover ? config.ogImage.height : null);
  const imageType = ctx.ogImageType ?? (usingCover ? config.ogImage.type : null);
  const imageAlt = ctx.ogImageAlt ?? (usingCover ? escapeAttr(coverAlt(t)) : '');
  const altLanguages = ctx.altLanguages ?? config.languages;
  const xDefault = ctx.xDefault ?? `${config.siteUrl}/${config.defaultLanguage}/${page}.html`;
  const alternates = altLanguages
    .map((l) => `<link rel="alternate" hreflang="${l}" href="${config.siteUrl}/${l}/${page}.html">`)
    .join('\n  ');
  const locale = OG_LOCALE[lang] || OG_LOCALE[config.defaultLanguage];
  const localeAlternates = ctx.omitHreflang
    ? ''
    : altLanguages
        .filter((l) => l !== lang && OG_LOCALE[l])
        .map((l) => `\n  <meta property="og:locale:alternate" content="${OG_LOCALE[l]}">`)
        .join('');
  const hreflangLinks = ctx.omitHreflang
    ? ''
    : `${alternates}\n  <link rel="alternate" hreflang="x-default" href="${xDefault}">`;
  const imageMeta = [
    imageWidth ? `\n  <meta property="og:image:width" content="${imageWidth}">` : '',
    imageHeight ? `\n  <meta property="og:image:height" content="${imageHeight}">` : '',
    imageType ? `\n  <meta property="og:image:type" content="${imageType}">` : '',
    imageAlt ? `\n  <meta property="og:image:alt" content="${imageAlt}">` : '',
  ].join('');
  const articleTagMeta = isArticle && Array.isArray(ctx.articleTags)
    ? ctx.articleTags.map((tag) => `\n  <meta property="article:tag" content="${escapeAttr(tag)}">`).join('')
    : '';
  const popup = renderPromoPopup(ctx);
  const jsonLd = noindex
    ? ''
    : jsonLdScript(structuredData({ ctx, title: plainTitle, description: rawDescription, canonical, image: ogImage }));
  const preloadMascot =
    page === 'index' && config.mascot.webp && config.mascot.languages.includes(lang)
      ? `\n  <link rel="preload" as="image" type="image/webp" imagesrcset="${[
          ...(config.mascot.srcset || []).map((item) => `${ctx.asset(item.src)} ${item.width}w`),
          `${ctx.asset(config.mascot.webp)} ${config.mascot.webpWidth}w`,
        ].join(', ')}" imagesizes="(min-width: 900px) 380px, 80vw" fetchpriority="high">`
      : '';

  return `<!doctype html>
<html lang="${lang}" dir="${t.meta.dir}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${securityMeta()}
  <title>${pageTitle}</title>
  <meta name="description" content="${description}">
  <meta name="theme-color" content="#0a0a0a">${noindex ? '\n  <meta name="robots" content="noindex, nofollow">' : ''}
  <link rel="canonical" href="${canonical}">
  ${hreflangLinks}
  <meta property="og:title" content="${ogTitle}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:type" content="${isArticle ? 'article' : 'website'}">${articleTagMeta}
  <meta property="og:site_name" content="${escapeAttr(t.meta.siteName)}">
  <meta property="og:locale" content="${locale}">${localeAlternates}
  <meta property="og:image" content="${ogImage}">${imageMeta}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${ogTitle}">
  <meta name="twitter:description" content="${twitterDescription}">
  <meta name="twitter:image" content="${ogImage}">
  <link rel="icon" href="${ctx.asset(ctx.favicon || 'img/logo/wegolden-mark-yellow.png')}" type="image/png">
  <link rel="apple-touch-icon" href="${ctx.asset('img/logo/wegolden-app-icon-yellow.png')}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>${FONT_PRELOAD[lang] ? `\n  <link rel="preload" href="${FONT_PRELOAD[lang]}" as="font" type="font/woff2" crossorigin>` : ''}
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?${FONTS[lang]}&display=swap">${preloadMascot}
  <link rel="stylesheet" href="${ctx.asset('css/site.css')}">${jsonLd}
</head>
<body class="page-${page}">
  <a class="skip-link" href="#main">${t.common.skip}</a>
  ${header(ctx)}
  <main id="main">
${body}
${NO_PROMO_STRIP.includes(page) ? '' : promoStrip(ctx)}
  </main>
  ${footer(ctx)}
  ${telegramFloat(ctx)}
  ${popup}
  <script src="${ctx.asset('js/main.js')}" defer></script>${scriptTag(ctx, { src: 'js/lead-form.js', module: true })}${popup ? `\n  <script src="${ctx.asset('js/promo-popup.js')}" defer></script>` : ''}${scripts.map((s) => scriptTag(ctx, s)).join('')}
</body>
</html>
`;
}

function scriptTag(ctx, spec) {
  const src = typeof spec === 'string' ? spec : spec.src;
  const type = spec && spec.module ? ' type="module"' : '';
  return `\n  <script src="${ctx.asset(src)}"${type} defer></script>`;
}

function stripPlain(value) {
  return String(value ?? '').replace(/<[^>]*>/g, '').trim();
}
