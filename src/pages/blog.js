import { escapeHtml } from '../blog/html.js';
import { pageHero, icon } from '../templates/components.js';
import { formatDate } from '../templates/blog.js';

/**
 * Blog index — /{lang}/blog.html
 * Cards come from i18n → blog.items (newest first). A new post = one entry there + one page in src/pages/.
 */
export default {
  title: (t) => t.pages.blog.title,
  render(ctx) {
    const b = ctx.t.pages.blog;
    const items = [...(ctx.blogItems ?? ctx.t.blog.items)].sort((x, y) => y.date.localeCompare(x.date));
    return `
    ${pageHero(b, ctx)}

    <section class="section">
      <div class="container">
        <div class="grid grid-3 blog-grid">
          ${items
            .map(
              (i) => `
          <article class="card blog-card">
            <div class="blog-card__meta">
              <span class="tag">${escapeHtml(i.tag)}</span>
              <time datetime="${i.date}">${formatDate(i.date, ctx.lang)}</time>
            </div>
            <h2 class="blog-card__title"><a href="${ctx.href(i.slug)}">${escapeHtml(i.title)}</a></h2>
            <p>${escapeHtml(i.excerpt)}</p>
            <a class="blog-card__link" href="${ctx.href(i.slug)}">${b.readMore}${icon('arrow')}</a>
          </article>`,
            )
            .join('')}
        </div>
      </div>
    </section>`;
  },
};
