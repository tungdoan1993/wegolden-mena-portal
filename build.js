/**
 * WeGolden MENA portal — static build (no dependencies).
 *   src/i18n/*.json    → copy per language
 *   src/pages/*.js     → page templates (one file per page)
 *   src/templates/     → layout, partials, components
 *   content/blog/      → Markdown articles, one folder per slug, optional per language
 *   public/            → static assets, copied as-is
 * Output: dist/{en,ar,fa}/*.html + dist/assets + dist/index.html (language redirect)
 *
 *   node build.js                  # publishable articles only (Asia/Dubai date <= today)
 *   node build.js --drafts         # also render tools/fixtures/blog (future dates still skipped)
 *   node build.js --out <dir>      # write to a directory other than dist/
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadArticles } from './src/blog/load.js';
import { renderArticle } from './src/blog/render-article.js';
import { escapeAttr, escapeHtml } from './src/blog/html.js';
import { articleDocumentTitle } from './src/blog/title.js';
import { config } from './src/config.js';
import { layout } from './src/templates/layout.js';

const ROOT = dirname(fileURLToPath(import.meta.url));

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function isDirectRun() {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(resolve(entry)).href;
}

export async function build({ out, drafts = false, now = new Date(), contentRoots, root = ROOT } = {}) {
  const dist = resolve(out ?? join(root, 'dist'));
  const dictionaries = Object.fromEntries(
    config.languages.map((lang) => [lang, JSON.parse(readFileSync(join(root, 'src/i18n', `${lang}.json`), 'utf8'))]),
  );
  const languages = config.languages.map((code) => ({ code, label: dictionaries[code].meta.label }));
  const roots = contentRoots ?? [join(root, 'content/blog'), ...(drafts ? [join(root, 'tools/fixtures/blog')] : [])];
  const { articles, skipped } = loadArticles({
    roots,
    root,
    reservedSlugs: config.pages,
    now,
  });

  rmSync(dist, { recursive: true, force: true });
  cpSync(join(root, 'public'), dist, { recursive: true });
  for (const article of articles) {
    if (article.imagesDir) cpSync(article.imagesDir, join(dist, 'blog', article.slug), { recursive: true });
  }

  let count = 0;
  for (const lang of config.languages) {
    const t = dictionaries[lang];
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
        href: (p) => `${p}.html`,
        asset: (p) => `../assets/${p}`,
        altLang: (l) => `../${l}/${page}.html`,
        ...(blogItems ? { blogItems } : {}),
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
      const ctx = {
        t,
        lang,
        page: article.slug,
        config,
        languages: languages.filter((item) => codes.includes(item.code)),
        href: (p) => `${p}.html`,
        asset: (p) => `../assets/${p}`,
        altLang: (l) => `../${l}/${article.slug}.html`,
        blogItems: blogItems ?? [...t.blog.items],
        isArticle: true,
        documentTitle: escapeHtml(doc.metaTitle ?? articleDocumentTitle(doc.title)),
        ogTitle: escapeAttr(doc.title),
        metaDescription: escapeAttr(doc.description),
        twitterDescription: escapeAttr(doc.description),
        altLanguages: codes,
        xDefault: `${config.siteUrl}/${xLang}/${article.slug}.html`,
        ...(doc.hero ? { ogImage: `${config.siteUrl}/blog/${article.slug}/${doc.hero.file}` } : {}),
      };
      const html = layout({ ctx, title: doc.title, body: renderArticle(ctx, doc) });
      writeFileSync(join(dist, lang, `${article.slug}.html`), html);
      count++;
    }
  }

  // Root: send visitors to their saved or browser language.
  writeFileSync(
    join(dist, 'index.html'),
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>WeGolden MENA</title>
<script>
  (function () {
    var langs = ${JSON.stringify(config.languages)}, pick = '${config.defaultLanguage}';
    try { var saved = localStorage.getItem('wg-lang'); if (langs.indexOf(saved) > -1) pick = saved; else throw 0; }
    catch (e) { var nav = (navigator.language || '').slice(0, 2); if (langs.indexOf(nav) > -1) pick = nav; }
    location.replace(pick + '/index.html');
  })();
</script></head>
<body style="background:#0a0a0a;color:#f5f5f5;font-family:system-ui;text-align:center;padding:4rem">
${languages.map((l) => `<a style="color:#ffc400;margin:0 1rem" href="${l.code}/index.html">${l.label}</a>`).join('')}
</body></html>
`,
  );

  // Hosting files: custom domain (GitHub Pages), robots, sitemap.
  writeFileSync(join(dist, 'CNAME'), `${config.domain}\n`);
  writeFileSync(join(dist, '.nojekyll'), '');
  writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /*/partner-area.html\nSitemap: ${config.siteUrl}/sitemap.xml\n`);
  const pageUrls = config.languages.flatMap((lang) =>
    config.pages
      .filter((page) => page !== 'partner-area')
      .map((page) => {
        const alts = [
          ...config.languages.map((alt) => `    <xhtml:link rel="alternate" hreflang="${alt}" href="${config.siteUrl}/${alt}/${page}.html"/>`),
          `    <xhtml:link rel="alternate" hreflang="x-default" href="${config.siteUrl}/${config.defaultLanguage}/${page}.html"/>`,
        ].join('\n');
        return `  <url>\n    <loc>${config.siteUrl}/${lang}/${page}.html</loc>\n${alts}\n  </url>`;
      }),
  );
  const articleUrls = articles.flatMap((article) => {
    const codes = config.languages.filter((lang) => article.byLang[lang]);
    const xLang = article.byLang.en ? 'en' : codes[0];
    return codes.map((lang) => {
      const alts = [
        ...codes.map((alt) => `    <xhtml:link rel="alternate" hreflang="${alt}" href="${config.siteUrl}/${alt}/${article.slug}.html"/>`),
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${config.siteUrl}/${xLang}/${article.slug}.html"/>`,
      ].join('\n');
      return `  <url>\n    <loc>${config.siteUrl}/${lang}/${article.slug}.html</loc>\n${alts}\n  </url>`;
    });
  });
  writeFileSync(
    join(dist, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${[...pageUrls, ...articleUrls].join('\n')}\n</urlset>\n`,
  );

  for (const item of skipped) {
    console.log(`– skip ${item.slug} (${item.lang}, ${item.date}): date is still in the future (Asia/Dubai)`);
  }
  const fromMarkdown = articles.reduce((sum, article) => sum + Object.keys(article.byLang).length, 0);
  const dest = relative(root, dist) || dist;
  console.log(`✔ Built ${count} pages${fromMarkdown ? ` (${fromMarkdown} from Markdown)` : ''} (${config.languages.join(', ')}) → ${dest}/`);
  return { count, articles, skipped, dist };
}

if (isDirectRun()) {
  build({ out: argValue('--out'), drafts: process.argv.includes('--drafts') }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
