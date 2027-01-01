/**
 * WeGolden MENA portal — static build (no dependencies).
 *   src/i18n/*.json    → copy per language
 *   src/markets/       → market config. config.editions maps a language to a market.
 *   src/pages/*.js     → page templates (one file per page)
 *   src/promo-popup.js → site-wide promo popup window (Asia/Dubai)
 *   src/templates/     → layout, partials, components
 *   content/blog/      → Markdown articles, one folder per slug, optional per language
 *   content/winners/   → approved monthly IB winner lists (YYYY-MM.json)
 *   public/            → static assets, copied as-is
 *   public/data/ib-weekly-event/current.json → unlisted board at /{lang}/partner-league/
 *   Old /{lang}/ib-weekly-cash-event/ URLs are meta-refresh pages with a canonical
 *   link to /partner-league/. GitHub Pages has no server redirects. The data URL
 *   stays /data/ib-weekly-event/current.json.
 * Output: dist/{en,ar,fa}/*.html + dist/assets + dist/index.html (language redirect) + dist/404.html
 *
 *   node build.js                  # publishable articles only (Asia/Dubai date <= today)
 *   node build.js --drafts         # also render tools/fixtures/blog, winners, and markets
 *   node build.js --out <dir>      # write to a directory other than dist/
 */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadArticles } from './src/blog/load.js';
import { loadWinners, selectWinners, winnerRegions } from './src/winners/load.js';
import { renderArticle } from './src/blog/render-article.js';
import { escapeAttr, escapeHtml } from './src/blog/html.js';
import { articleDocumentTitle } from './src/blog/title.js';
import { config } from './src/config.js';
import { loadMarkets, loadPreparedEditions, mergeDraftCopy } from './src/markets/load.js';
import { resolvePromos, topbarSentence } from './src/markets/resolve.js';
import { gitLastmod, notFoundHtml, pageDescription, rootHtml, sitemapUrl } from './src/seo.js';
import { OFFERS, MAIN_OFFER, offerCopy, offerNavLabel, renderOffer, redirectHtml } from './src/promotions/offers.js';
import { layout } from './src/templates/layout.js';

const ROOT = dirname(fileURLToPath(import.meta.url));

/**
 * Real pages are /{lang}/partner-league/ and /terms/. The old ib-weekly-cash-event
 * folders only refresh to those URLs. Both stay noindex and out of the sitemap.
 * The page id stays ib-weekly-cash-event so the i18n keys and CSS hooks do not move.
 */
function refreshPage({ lang, title, canonical }) {
  const safeTitle = String(title).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<link rel="canonical" href="${canonical}">
<meta http-equiv="refresh" content="0; url=${canonical}">
<title>${safeTitle}</title>
</head>
<body>
<p><a href="${canonical}">${safeTitle}</a></p>
</body>
</html>
`;
}

/** Not in config.pages, so both URLs stay out of the sitemap and the public hreflang. */
async function renderUnlistedEvent({ dist, lang, t, edition, languages, now, eventData }) {
  const specs = [
    {
      file: './src/pages/ib-weekly-cash-event.js',
      page: 'ib-weekly-cash-event',
      out: join(dist, lang, 'partner-league', 'index.html'),
      href: (p) => `../${p}.html`,
      asset: (p) => `../../assets/${p}`,
      altLang: (code) => `../../${code}/partner-league/`,
      canonical: `${config.siteUrl}/${lang}/partner-league/`,
      termsHref: 'terms/',
      eventHref: './',
      ogImage: `${config.siteUrl}/assets/img/og/ib-weekly-cash-event.webp`,
      ogImageWidth: 1200,
      ogImageHeight: 630,
      ogImageType: 'image/webp',
      ogImageAlt: 'WeGolden',
      favicon: 'img/logo/wegolden-app-icon-yellow.png',
    },
    {
      file: './src/pages/ib-weekly-cash-event-terms.js',
      page: 'ib-weekly-cash-event-terms',
      out: join(dist, lang, 'partner-league', 'terms', 'index.html'),
      href: (p) => `../../${p}.html`,
      asset: (p) => `../../../assets/${p}`,
      altLang: (code) => `../../../${code}/partner-league/terms/`,
      canonical: `${config.siteUrl}/${lang}/partner-league/terms/`,
      termsHref: './',
      eventHref: '../',
      favicon: 'img/logo/wegolden-app-icon-yellow.png',
    },
  ];
  for (const spec of specs) {
    const { default: tpl } = await import(spec.file);
    const ctx = {
      t,
      lang,
      page: spec.page,
      config,
      languages,
      market: edition.market,
      promos: edition.promos,
      topbarText: edition.topbarText,
      href: spec.href,
      asset: spec.asset,
      altLang: spec.altLang,
      winners: edition.winners,
      now,
      eventData,
      termsHref: spec.termsHref,
      eventHref: spec.eventHref,
      canonical: spec.canonical,
      omitHreflang: true,
      ...(spec.favicon ? { favicon: spec.favicon } : {}),
      ...(spec.ogImage
        ? {
            ogImage: spec.ogImage,
            ogImageWidth: spec.ogImageWidth,
            ogImageHeight: spec.ogImageHeight,
            ogImageType: spec.ogImageType,
            ogImageAlt: spec.ogImageAlt,
          }
        : {}),
    };
    const html = layout({ ctx, title: tpl.title(t), body: tpl.render(ctx), scripts: tpl.scripts, noindex: true });
    mkdirSync(dirname(spec.out), { recursive: true });
    writeFileSync(spec.out, html);
  }
  const eventTitle = t.pages['ib-weekly-cash-event'].title;
  const termsTitle = t.pages['ib-weekly-cash-event-terms'].title;
  const legacy = [
    {
      out: join(dist, lang, 'ib-weekly-cash-event', 'index.html'),
      title: eventTitle,
      canonical: `${config.siteUrl}/${lang}/partner-league/`,
    },
    {
      out: join(dist, lang, 'ib-weekly-cash-event', 'terms', 'index.html'),
      title: termsTitle,
      canonical: `${config.siteUrl}/${lang}/partner-league/terms/`,
    },
  ];
  for (const item of legacy) {
    mkdirSync(dirname(item.out), { recursive: true });
    writeFileSync(item.out, refreshPage({ lang, title: item.title, canonical: item.canonical }));
  }
}

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function isDirectRun() {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(resolve(entry)).href;
}

const SHARED_SOURCES = [
  'src/seo.js',
  'src/config.js',
  'src/markets/global.json',
  'src/markets/ir.json',
  'src/markets/resolve.js',
  'src/templates/layout.js',
  'src/templates/components.js',
  'src/templates/partials/header.js',
  'src/templates/partials/footer.js',
  'src/templates/telegram-float.js',
  'src/telegram.js',
];

export async function build({ out, drafts = false, now = new Date(), contentRoots, winnerRoots, root = ROOT } = {}) {
  const dist = resolve(out ?? join(root, 'dist'));
  const dictionaries = mergeDraftCopy(
    Object.fromEntries(
      config.languages.map((lang) => [lang, JSON.parse(readFileSync(join(root, 'src/i18n', `${lang}.json`), 'utf8'))]),
    ),
    { root, drafts },
  );
  const markets = loadMarkets({ root, drafts });
  loadPreparedEditions({ root, markets, languages: config.languages, editions: config.editions });
  for (const [market, doc] of Object.entries(markets)) winnerRegions(doc, market);
  const languages = config.languages.map((code) => ({ code, label: dictionaries[code].meta.label }));
  const roots = contentRoots ?? [join(root, 'content/blog'), ...(drafts ? [join(root, 'tools/fixtures/blog')] : [])];
  const { articles, skipped } = loadArticles({
    roots,
    root,
    reservedSlugs: [...config.pages, 'promotions', 'ib-weekly-cash-event', 'partner-league'],
    now,
  });
  const wRoots = winnerRoots ?? [join(root, 'content/winners'), ...(drafts ? [join(root, 'tools/fixtures/winners')] : [])];
  const winners = loadWinners({ roots: wRoots, root, drafts });
  const eventData = JSON.parse(readFileSync(join(root, 'public/data/ib-weekly-event/current.json'), 'utf8'));

  function marketContext(lang) {
    const market = config.editions?.[lang];
    const doc = market ? markets[market] : undefined;
    if (!doc) throw new Error(`Language "${lang}" is not mapped to a market in config.editions`);
    const promos = resolvePromos(doc, { market, t: dictionaries[lang], now, where: `market ${market}` });
    const regions = winnerRegions(doc, market);
    return {
      market,
      promos,
      topbarText: topbarSentence(promos, dictionaries[lang]),
      winners: { cards: selectWinners(winners.cards, { regions }), skipped: winners.skipped },
    };
  }

  function pageLastmod(page, lang) {
    const paths = [`src/pages/${page}.js`, `src/i18n/${lang}.json`, ...SHARED_SOURCES];
    if (page === 'blog' || page === 'forex-bonus' || page === 'guides') paths.push('src/templates/blog.js');
    if (page === 'partners') {
      paths.push('src/winners/load.js', 'src/winners/render.js', 'src/winners/flags.js', 'content/winners');
    }
    return gitLastmod(root, paths);
  }

  function articleLastmod(article, lang) {
    const doc = article.byLang[lang];
    const paths = ['src/templates/layout.js', 'src/seo.js'];
    if (doc?.file) paths.push(relative(root, doc.file));
    return gitLastmod(root, paths);
  }

  rmSync(dist, { recursive: true, force: true });
  cpSync(join(root, 'public'), dist, { recursive: true });
  const cssDir = join(dist, 'assets/css');
  const cssBundle = ['tokens.css', 'base.css', 'layout.css', 'components.css', 'pages.css', 'promo-popup.css']
    .map((file) => readFileSync(join(cssDir, file), 'utf8'))
    .join('\n');
  writeFileSync(join(cssDir, 'site.css'), cssBundle);
  for (const article of articles) {
    if (article.imagesDir) cpSync(article.imagesDir, join(dist, 'blog', article.slug), { recursive: true });
  }

  let count = 0;
  for (const lang of config.languages) {
    const t = dictionaries[lang];
    const edition = marketContext(lang);
    mkdirSync(join(dist, lang), { recursive: true });
    const extra = articles.flatMap((article) => {
      const doc = article.byLang[lang];
      if (!doc) return [];
      return [{ slug: article.slug, tag: doc.tag, date: doc.date, minutes: doc.minutes, excerpt: doc.excerpt, title: doc.title, category: doc.category }];
    });
    const blogItems = extra.length ? [...t.blog.items, ...extra] : undefined;

    for (const page of config.pages) {
      const { default: tpl } = await import(`./src/pages/${page}.js`);
      const ctx = {
        t,
        lang,
        page,
        config,
        languages,
        market: edition.market,
        promos: edition.promos,
        topbarText: edition.topbarText,
        href: (p) => `${p}.html`,
        asset: (p) => `../assets/${p}`,
        altLang: (l) => `../${l}/${page}.html`,
        eventHref: 'partner-league/',
        termsHref: 'partner-league/terms/',
        ...(blogItems ? { blogItems } : {}),
        winners: edition.winners,
        now,
      };
      const html = layout({ ctx, title: tpl.title(t), body: tpl.render(ctx), scripts: tpl.scripts, noindex: tpl.noindex });
      writeFileSync(join(dist, lang, `${page}.html`), html);
      count++;
    }

    for (const article of articles) {
      const doc = article.byLang[lang];
      if (!doc) continue;
      const codes = config.languages.filter((code) => article.byLang[code]);
      const xLang = article.byLang.en ? 'en' : codes[0];
      const heroImage = doc.hero
        ? {
            ogImage: `${config.siteUrl}/blog/${article.slug}/${doc.hero.file}`,
            ...(doc.hero.width ? { ogImageWidth: doc.hero.width } : {}),
            ...(doc.hero.height ? { ogImageHeight: doc.hero.height } : {}),
            ...(doc.hero.alt ? { ogImageAlt: escapeAttr(doc.hero.alt) } : {}),
          }
        : {};
      const ctx = {
        t,
        lang,
        page: article.slug,
        config,
        languages: languages.filter((item) => codes.includes(item.code)),
        market: edition.market,
        promos: edition.promos,
        topbarText: edition.topbarText,
        href: (p) => `${p}.html`,
        asset: (p) => `../assets/${p}`,
        altLang: (l) => `../${l}/${article.slug}.html`,
        eventHref: 'partner-league/',
        termsHref: 'partner-league/terms/',
        winners: edition.winners,
        now,
        blogItems: blogItems ?? [...t.blog.items],
        isArticle: true,
        documentTitle: escapeHtml(doc.metaTitle ?? articleDocumentTitle(doc.title)),
        ogTitle: escapeAttr(doc.title),
        metaDescription: escapeAttr(doc.description),
        twitterDescription: escapeAttr(doc.description),
        altLanguages: codes,
        xDefault: `${config.siteUrl}/${xLang}/${article.slug}.html`,
        articleTags: doc.hashtags,
        ...heroImage,
      };
      const html = layout({ ctx, title: doc.title, body: renderArticle(ctx, doc) });
      writeFileSync(join(dist, lang, `${article.slug}.html`), html);
      count++;
    }

    const promoDir = join(dist, lang, 'promotions');
    mkdirSync(promoDir, { recursive: true });
    for (const offer of OFFERS) {
      const copy = offerCopy(t, offer);
      const ctx = {
        t,
        lang,
        page: `promotions/${offer.slug}`,
        config,
        languages,
        market: edition.market,
        promos: edition.promos,
        topbarText: edition.topbarText,
        href: (p) => `../${p}.html`,
        asset: (p) => `../../assets/${p}`,
        altLang: (l) => `../../${l}/promotions/${offer.slug}.html`,
        eventHref: '../partner-league/',
        termsHref: '../partner-league/terms/',
        winners: edition.winners,
        now,
        metaDescription: escapeAttr(copy.description),
        ...(blogItems ? { blogItems } : {}),
      };
      const html = layout({ ctx, title: copy.title, body: renderOffer(ctx, offer) });
      writeFileSync(join(promoDir, `${offer.slug}.html`), html);
      count++;
    }
    writeFileSync(
      join(dist, lang, 'promotions.html'),
      redirectHtml({
        lang,
        dir: t.meta.dir,
        title: t.pages.promotions.title,
        canonical: `${config.siteUrl}/${lang}/promotions/${MAIN_OFFER}.html`,
        defaultHref: `promotions/${MAIN_OFFER}.html`,
        labels: OFFERS.map((offer) => offerNavLabel(t, offer)),
      }),
    );
    count++;

    await renderUnlistedEvent({ dist, lang, t, edition, languages, now, eventData });
    count += 2;
  }

  // Root: send visitors to their saved or browser language. Not listed in the sitemap.
  writeFileSync(
    join(dist, 'index.html'),
    rootHtml({
      config,
      languages,
      description: pageDescription(dictionaries[config.defaultLanguage], 'index'),
    }),
  );
  writeFileSync(join(dist, '404.html'), notFoundHtml({ languages }));

  // Hosting files: custom domain (GitHub Pages), robots, sitemap.
  writeFileSync(join(dist, 'CNAME'), `${config.domain}\n`);
  writeFileSync(join(dist, '.nojekyll'), '');
  writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /*/partner-area.html\nSitemap: ${config.siteUrl}/sitemap.xml\n`);
  const pageUrls = config.languages.flatMap((lang) =>
    config.pages
      .filter((page) => page !== 'partner-area')
      .map((page) =>
        sitemapUrl({
          loc: `${config.siteUrl}/${lang}/${page}.html`,
          lastmod: pageLastmod(page, lang),
          alternates: [
            ...config.languages.map((alt) => ({ hreflang: alt, href: `${config.siteUrl}/${alt}/${page}.html` })),
            { hreflang: 'x-default', href: `${config.siteUrl}/${config.defaultLanguage}/${page}.html` },
          ],
        }),
      ),
  );
  const offerLastmod = (lang) =>
    gitLastmod(root, ['src/promotions/offers.js', `src/i18n/${lang}.json`, ...SHARED_SOURCES]);
  const offerUrls = config.languages.flatMap((lang) =>
    OFFERS.map((offer) =>
      sitemapUrl({
        loc: `${config.siteUrl}/${lang}/promotions/${offer.slug}.html`,
        lastmod: offerLastmod(lang),
        alternates: [
          ...config.languages.map((alt) => ({
            hreflang: alt,
            href: `${config.siteUrl}/${alt}/promotions/${offer.slug}.html`,
          })),
          { hreflang: 'x-default', href: `${config.siteUrl}/${config.defaultLanguage}/promotions/${offer.slug}.html` },
        ],
      }),
    ),
  );
  const articleUrls = articles.flatMap((article) => {
    const codes = config.languages.filter((lang) => article.byLang[lang]);
    const xLang = article.byLang.en ? 'en' : codes[0];
    return codes.map((lang) =>
      sitemapUrl({
        loc: `${config.siteUrl}/${lang}/${article.slug}.html`,
        lastmod: articleLastmod(article, lang),
        alternates: [
          ...codes.map((alt) => ({ hreflang: alt, href: `${config.siteUrl}/${alt}/${article.slug}.html` })),
          { hreflang: 'x-default', href: `${config.siteUrl}/${xLang}/${article.slug}.html` },
        ],
      }),
    );
  });
  writeFileSync(
    join(dist, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${[...pageUrls, ...offerUrls, ...articleUrls].join('\n')}\n</urlset>\n`,
  );

  for (const item of skipped) {
    console.log(`– skip ${item.slug} (${item.lang}, ${item.date}): date is still in the future (Asia/Dubai)`);
  }
  for (const item of winners.skipped) {
    console.log(`– skip winners ${item.month}: ${item.reason}`);
  }
  versionBuiltAssets(dist);

  const fromMarkdown = articles.reduce((sum, article) => sum + Object.keys(article.byLang).length, 0);
  const dest = relative(root, dist) || dist;
  console.log(`✔ Built ${count} pages${fromMarkdown ? ` (${fromMarkdown} from Markdown)` : ''} (${config.languages.join(', ')}) → ${dest}/`);
  return { count, articles, skipped, dist };
}

function walkFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(path));
    else out.push(path);
  }
  return out;
}

function shortHash(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 8);
}

function versionAssetUrl(url, fromFile) {
  if (/^(?:https?:|\/\/|data:|mailto:)/i.test(url)) return null;
  const hashAt = url.indexOf('#');
  const beforeHash = hashAt >= 0 ? url.slice(0, hashAt) : url;
  const fragment = hashAt >= 0 ? url.slice(hashAt) : '';
  const clean = beforeHash.split('?')[0];
  if (!/\.(?:css|js)$/i.test(clean)) return null;
  const abs = resolve(dirname(fromFile), clean);
  if (!existsSync(abs)) return null;
  return `${clean}?v=${shortHash(abs)}${fragment}`;
}

/** Content-hash local CSS/JS in HTML, and local images referenced from CSS. */
export function versionBuiltAssets(dist) {
  for (const cssFile of walkFiles(dist).filter((file) => file.endsWith('.css'))) {
    const css = readFileSync(cssFile, 'utf8');
    const next = css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (full, quote, raw) => {
      const spec = raw.trim();
      if (/^(?:data:|https?:|\/\/)/i.test(spec)) return full;
      const hashAt = spec.indexOf('#');
      const beforeHash = hashAt >= 0 ? spec.slice(0, hashAt) : spec;
      const fragment = hashAt >= 0 ? spec.slice(hashAt) : '';
      const clean = beforeHash.split('?')[0];
      const abs = resolve(dirname(cssFile), clean);
      if (!existsSync(abs)) return full;
      return `url(${quote}${clean}?v=${shortHash(abs)}${fragment}${quote})`;
    });
    if (next !== css) writeFileSync(cssFile, next);
  }

  for (const htmlFile of walkFiles(dist).filter((file) => file.endsWith('.html'))) {
    let html = readFileSync(htmlFile, 'utf8');
    html = html.replace(/<link\b[^>]*>/gi, (tag) => {
      if (!/\brel\s*=\s*["']stylesheet["']/i.test(tag)) return tag;
      return tag.replace(/\bhref\s*=\s*(["'])([^"']+)\1/i, (all, quote, url) => {
        const next = versionAssetUrl(url, htmlFile);
        return next ? `href=${quote}${next}${quote}` : all;
      });
    });
    html = html.replace(/<script\b[^>]*>/gi, (tag) =>
      tag.replace(/\bsrc\s*=\s*(["'])([^"']+)\1/i, (all, quote, url) => {
        const next = versionAssetUrl(url, htmlFile);
        return next ? `src=${quote}${next}${quote}` : all;
      }),
    );
    writeFileSync(htmlFile, html);
  }
}

if (isDirectRun()) {
  build({ out: argValue('--out'), drafts: process.argv.includes('--drafts') }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
