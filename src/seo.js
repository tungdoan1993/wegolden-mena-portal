/**
 * Crawl and share metadata for the static build.
 *
 * A page may set `description` as its meta description; that text is used
 * as written. Otherwise the description is the hero/lead, shortened only
 * when that text runs past ~160 characters.
 *
 * The Markdown blog pipeline (when present) may pass pre-escaped head fields
 * on ctx: documentTitle, ogTitle, metaDescription, twitterDescription, ogImage,
 * ogImageWidth, ogImageHeight, ogImageAlt, ogImageType, altLanguages, xDefault,
 * isArticle. Those values are used as given.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

export const DESC_MAX = 160;
/** A finished sentence a few characters over the guide length is kept whole. */
const DESC_SOFT_MAX = 165;
export const TITLE_MAX = 60;
/** Shorter brand suffix so article document titles stay within TITLE_MAX. */
export const ARTICLE_SUFFIX = ' | WeGolden';

export const OG_LOCALE = { en: 'en_US', ar: 'ar_AR', fa: 'fa_IR' };

const CLAUSE = new Set([',', '،', ';', '؛', '—', '–']);

export function charLength(value) {
  return [...String(value)].length;
}

export function stripTags(value) {
  return String(value).replace(/<[^>]*>/g, '');
}

export function escapeHtml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function escapeAttr(value) {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

/** Undo attribute escaping from the blog pipeline so JSON-LD gets plain text. */
export function decodeAttr(value) {
  return String(value)
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function pageBlock(t, page) {
  if (!t.pages) return null;
  if (t.pages[page]) return t.pages[page];
  if (page === 'partner-area') return t.pages.partnerArea || null;
  return null;
}

/**
 * Meta description from the page lead. Full text when it already fits.
 * A finished sentence up to 165 characters is kept. Longer text is cut on a
 * clause mark (comma, semicolon, dash) so it does not stop mid-phrase.
 */
export function toMetaDescription(lead) {
  const text = stripTags(lead).replace(/\s+/g, ' ').trim();
  const chars = [...text];
  if (chars.length <= DESC_MAX) return text;
  if (chars.length <= DESC_SOFT_MAX && /[.!?؟]$/.test(text)) return text;
  let best = '';
  for (let i = 0; i < chars.length && i < DESC_MAX; i++) {
    if (!CLAUSE.has(chars[i])) continue;
    const candidate = chars.slice(0, i).join('').replace(/[\s,;:–—\-،؛]+$/u, '').trim();
    if (charLength(candidate) >= 120) best = candidate;
  }
  if (best) return best;
  let slice = chars.slice(0, DESC_MAX).join('');
  const space = slice.lastIndexOf(' ');
  if (space >= 120) slice = slice.slice(0, space);
  return slice.replace(/[\s,;:–—\-،؛]+$/u, '').trim();
}

export function pageDescription(t, page) {
  const block = page === 'index' ? null : pageBlock(t, page);
  const explicit = typeof block?.description === 'string' ? block.description : '';
  if (explicit.trim()) return stripTags(explicit).replace(/\s+/g, ' ').trim();
  const lead = page === 'index' ? t.hero?.lead : block?.lead;
  return toMetaDescription(lead || t.meta?.description || '');
}

export function articleItem(ctx) {
  const items = ctx.blogItems ?? ctx.t.blog?.items ?? [];
  return items.find((item) => item.slug === ctx.page) || null;
}

export function isArticlePage(ctx) {
  return Boolean(ctx.isArticle) || Boolean(articleItem(ctx));
}

/**
 * Document title. Article pages use " | WeGolden" when " — {siteName}"
 * would pass 60 characters, and the article title alone if that is still over.
 * The article title itself is never truncated.
 */
export function documentTitle(t, page, title, isArticle) {
  if (page === 'index') return `${t.meta.siteName} — ${t.nav.index}`;
  const full = `${title} — ${t.meta.siteName}`;
  if (!isArticle || charLength(full) <= TITLE_MAX) return full;
  const short = `${title}${ARTICLE_SUFFIX}`;
  if (charLength(short) <= TITLE_MAX) return short;
  return String(title);
}

/** Alt text for the default share image, built only from existing hero copy. */
export function coverAlt(t) {
  const headline = stripTags(t.hero?.title || '').replace(/\s+/g, ' ').trim();
  const mascot = String(t.hero?.mascotAlt || '').trim();
  return [headline, mascot].filter(Boolean).join('. ');
}

function sameAs(config) {
  const urls = new Set();
  if (config.links.mainSite) urls.add(config.links.mainSite);
  for (const group of Object.values(config.links.social || {})) {
    for (const url of Object.values(group)) urls.add(url);
  }
  return [...urls].sort();
}

function breadcrumb(ctx, title, canonical) {
  const { t, lang, page, config } = ctx;
  const home = `${config.siteUrl}/${lang}/index.html`;
  const crumbs = [{ name: t.nav.index, item: home }];
  if (page !== 'index') {
    const article = isArticlePage(ctx) && page !== 'blog';
    if (article) crumbs.push({ name: t.nav.blog, item: `${config.siteUrl}/${lang}/blog.html` });
    crumbs.push({ name: article ? stripTags(title) : t.nav[page] || stripTags(title), item: canonical });
  }
  return {
    '@type': 'BreadcrumbList',
    '@id': `${canonical}#breadcrumb`,
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: crumb.item,
    })),
  };
}

/** Organization + WebSite + BreadcrumbList, and BlogPosting on posts. No ratings. */
export function structuredData({ ctx, title, description, canonical, image }) {
  const { config, lang } = ctx;
  const orgId = `${config.siteUrl}/#organization`;
  const graph = [
    {
      '@type': 'Organization',
      '@id': orgId,
      name: 'WeGolden',
      alternateName: 'WeGolden MENA',
      url: config.siteUrl,
      logo: {
        '@type': 'ImageObject',
        url: `${config.siteUrl}/assets/img/logo/wegolden-tm-logo-yellow-1200w.png`,
      },
      email: config.contact.support,
      sameAs: sameAs(config),
    },
    {
      '@type': 'WebSite',
      '@id': `${config.siteUrl}/#website`,
      url: `${config.siteUrl}/${config.defaultLanguage}/index.html`,
      name: 'WeGolden MENA',
      inLanguage: [...config.languages],
      publisher: { '@id': orgId },
    },
    breadcrumb(ctx, title, canonical),
  ];
  if (isArticlePage(ctx)) {
    const item = articleItem(ctx);
    const article = {
      '@type': 'BlogPosting',
      '@id': `${canonical}#article`,
      headline: stripTags(title),
      description,
      inLanguage: lang,
      mainEntityOfPage: canonical,
      image,
      author: { '@id': orgId },
      publisher: { '@id': orgId },
    };
    if (item?.date && /^\d{4}-\d{2}-\d{2}$/.test(item.date)) article.datePublished = item.date;
    graph.push(article);
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

export function jsonLdScript(data) {
  if (!data) return '';
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return `\n  <script type="application/ld+json">${json}</script>`;
}

/** YYYY-MM-DD of the newest commit touching any of paths, else HEAD, else today. */
export function gitLastmod(root, paths) {
  const read = (args) => {
    try {
      return execFileSync('git', ['--no-pager', ...args], {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    } catch {
      return '';
    }
  };
  const dated = read(['log', '-1', '--format=%cs', '--', ...paths]);
  if (/^\d{4}-\d{2}-\d{2}$/.test(dated)) return dated;
  const head = read(['show', '-s', '--format=%cs', 'HEAD']);
  if (/^\d{4}-\d{2}-\d{2}$/.test(head)) return head;
  return new Date().toISOString().slice(0, 10);
}

export function sitemapUrl({ loc, lastmod, alternates }) {
  const links = alternates
    .map((alt) => `    <xhtml:link rel="alternate" hreflang="${alt.hreflang}" href="${alt.href}"/>`)
    .join('\n');
  return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n${links}\n  </url>`;
}

/**
 * Meta CSP. Browsers enforce this together with the Cloudflare response
 * header, so HubSpot Livechat and Forms hosts listed on that header must
 * also appear here. frame-ancestors and upgrade-insecure-requests are
 * header-only (or would break http://localhost), so they are not included.
 * Inline style attributes (tier bars) need style-src-attr. The 404 page has
 * one style element, so style-src-elem allows unsafe-inline. Portal pages
 * have no inline scripts; the language gate passes scriptHash for its redirect.
 * The promo popup is assets/js/promo-popup.js on script-src 'self'. Keep it
 * external: this policy has no 'unsafe-inline' for scripts or event handlers.
 * Cloudflare Web Analytics injects beacon.min.js from static.cloudflareinsights.com;
 * that beacon posts to cloudflareinsights.com.
 * style-src-elem repeats the HubSpot style hosts because it overrides style-src
 * for stylesheet and <style> elements.
 */
export function contentSecurityPolicy({ scriptHash } = {}) {
  const hubspotStyles = 'https://*.hsforms.net https://*.usemessages.com https://static.hsappstatic.net';
  const scriptSrc = `${scriptHash ? `script-src 'self' '${scriptHash}'` : "script-src 'self'"} https://static.cloudflareinsights.com https://*.hs-scripts.com https://*.usemessages.com https://*.hs-analytics.net https://*.hs-banner.com https://*.hscollectedforms.net https://*.hsforms.net https://static.hsappstatic.net`;
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    scriptSrc,
    `style-src 'self' https://fonts.googleapis.com ${hubspotStyles}`,
    `style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com ${hubspotStyles}`,
    "style-src-attr 'unsafe-inline'",
    "font-src 'self' https://fonts.gstatic.com https://static.hsappstatic.net https://*.hubspotusercontent-na1.net https://*.hubspotusercontent-na2.net",
    "img-src 'self' data: blob: https://*.hubspot.com https://*.hsforms.com https://*.hubspotusercontent-na1.net https://*.hubspotusercontent-na2.net https://*.hubspotusercontent00.net https://*.hubspotusercontent10.net https://*.hubspotusercontent20.net https://*.hubspotusercontent30.net https://*.hubspotusercontent40.net",
    "connect-src 'self' https://api.hsforms.com https://cloudflareinsights.com https://*.hubspot.com https://*.hubapi.com https://*.hsforms.com https://*.usemessages.com https://*.hs-analytics.net https://*.hs-banner.com https://*.hscollectedforms.net wss://*.usemessages.com wss://*.hubspot.com",
    "frame-src 'self' https://www.linkedin.com https://www.youtube-nocookie.com https://*.hubspot.com https://*.usemessages.com https://*.hsforms.net https://*.hsforms.com",
    "form-action 'self' https://*.hsforms.com https://*.hubspot.com",
    "worker-src 'none'",
    "manifest-src 'self'",
  ].join('; ');
}

export function securityMeta({ scriptHash } = {}) {
  return `<meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy({ scriptHash })}">
  <meta name="referrer" content="strict-origin-when-cross-origin">`;
}

/** sha256- hash of an inline script body, for the language-gate CSP. */
export function scriptCspHash(source) {
  return `sha256-${createHash('sha256').update(source).digest('base64')}`;
}

/** Language gate at /. Canonical and hreflang match the English home page. */
export function rootHtml({ config, languages, description }) {
  const home = (lang) => `${config.siteUrl}/${lang}/index.html`;
  const alternates = [
    ...config.languages.map((lang) => `<link rel="alternate" hreflang="${lang}" href="${home(lang)}">`),
    `<link rel="alternate" hreflang="x-default" href="${home(config.defaultLanguage)}">`,
  ].join('\n');
  const links = languages
    .map((l) => `<a style="color:#ffc400;margin:0 1rem" href="${l.code}/index.html">${escapeHtml(l.label)}</a>`)
    .join('');
  const redirectScript = `(function () {
    var langs = ${JSON.stringify(config.languages)}, pick = '${config.defaultLanguage}';
    try { var saved = localStorage.getItem('wg-lang'); if (langs.indexOf(saved) > -1) pick = saved; else throw 0; }
    catch (e) { var nav = (navigator.language || '').slice(0, 2); if (langs.indexOf(nav) > -1) pick = nav; }
    location.replace(pick + '/index.html');
  })();`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${securityMeta({ scriptHash: scriptCspHash(redirectScript) })}
<title>WeGolden MENA</title>
<meta name="description" content="${escapeAttr(description)}">
<link rel="canonical" href="${home(config.defaultLanguage)}">
${alternates}
<script>${redirectScript}</script></head>
<body style="background:#0a0a0a;color:#f5f5f5;font-family:system-ui;text-align:center;padding:4rem">
<p style="max-width:40rem;margin:0 auto 1.5rem;line-height:1.5">${escapeHtml(description)}</p>
${links}
</body></html>
`;
}

/** Branded GitHub Pages 404. noindex, follow, with a link to each language home. */
export function notFoundHtml({ languages }) {
  const lines = [
    { lang: 'ar', dir: 'rtl', text: 'الصفحة غير موجودة' },
    { lang: 'fa', dir: 'rtl', text: 'صفحه پیدا نشد' },
  ];
  const copy = lines
    .map((line) => `<p lang="${line.lang}" dir="${line.dir}">${escapeHtml(line.text)}</p>`)
    .join('\n    ');
  const links = languages
    .map((l) => `<a href="/${l.code}/index.html">${escapeHtml(l.label)}</a>`)
    .join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${securityMeta()}
  <title>Page not found — WeGolden MENA</title>
  <meta name="robots" content="noindex, follow">
  <link rel="icon" href="/assets/img/logo/wegolden-mark-yellow.png" type="image/png">
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0a0a0a; color: #f5f5f5; font-family: system-ui, sans-serif; text-align: center; padding: 2rem; }
    img { height: 56px; width: auto; margin: 0 auto 1.5rem; }
    h1 { font-size: 1.6rem; font-weight: 700; margin: 0 0 0.4rem; }
    p { margin: 0.2rem 0; color: #a3a3a3; }
    nav { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.75rem 1.5rem; margin-top: 1.75rem; }
    a { color: #ffc400; font-weight: 700; text-decoration: none; }
    a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <main>
    <img src="/assets/img/logo/wegolden-mena-logo-white.png" alt="WeGolden MENA" width="660" height="288">
    <h1>Page not found</h1>
    ${copy}
    <nav>${links}</nav>
  </main>
</body>
</html>
`;
}
