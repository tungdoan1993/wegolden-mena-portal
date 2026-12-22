import { articleBar, formatDate } from '../templates/blog.js';
import { pageHero } from '../templates/components.js';
import { escapeAttr, escapeHtml } from './html.js';

function dimensions(image) {
  return image.width && image.height ? ` width="${image.width}" height="${image.height}"` : '';
}

function sourcesSection(ctx, doc) {
  if (!doc.sources.length) return '';
  const copy = ctx.t.pages.blog;
  const items = doc.sources
    .map((source) => {
      const accessed = source.accessed
        ? ` <span class="article-sources__accessed">${escapeHtml(copy.accessed)} <time datetime="${escapeAttr(source.accessed)}">${formatDate(source.accessed, ctx.lang)}</time></span>`
        : '';
      return `<li><a href="${escapeAttr(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.title)}</a>${accessed}</li>`;
    })
    .join('\n          ');
  return `
    <section class="section" id="sources">
      <div class="container narrow">
        <h2 class="section-title">${escapeHtml(copy.sources)}</h2>
        <ol class="article-sources">
          ${items}
        </ol>
      </div>
    </section>`;
}

/** Plain-text hashtags after the article body. One LTR run so Arabic pages keep tag order and start alignment. */
function hashtagsLine(doc) {
  if (!Array.isArray(doc.hashtags) || doc.hashtags.length === 0) return '';
  const tags = doc.hashtags.map((tag) => escapeHtml(tag)).join(' ');
  return `\n          <p class="article-hashtags"><span dir="ltr">${tags}</span></p>`;
}

/** Article body in the same shell as hand-written posts: page hero, article bar, footer risk warning via the layout. */
export function renderArticle(ctx, doc) {
  const hero = doc.hero
    ? `<img class="article-hero" src="${escapeAttr(doc.hero.src)}" alt="${escapeAttr(doc.hero.alt)}"${dimensions(doc.hero)} decoding="async" fetchpriority="high">`
    : '';
  return `
    ${pageHero({ title: escapeHtml(doc.title), lead: escapeHtml(doc.excerpt) }, ctx)}
    ${articleBar(ctx, doc.slug)}

    <article class="article" data-category="${escapeAttr(doc.category)}">
      <section class="section section--tight">
        <div class="container narrow article-body">
          ${hero}
          ${doc.html}${hashtagsLine(doc)}
        </div>
      </section>
      ${sourcesSection(ctx, doc)}
    </article>`;
}
