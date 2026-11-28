import { escapeHtml } from '../blog/html.js';
import { icon } from './components.js';

/** Blog helpers shared by the blog index, article pages and the Guides teaser. */

const LOCALES = {
  en: 'en-GB',
  ar: 'ar-EG-u-nu-latn',
  fa: 'fa-IR-u-ca-gregory-nu-latn',
};

/** "2026-11-26" → "26 November 2026" / "26 نوفمبر 2026" / "26 نوامبر 2026" (Gregorian, Latin digits). */
export function formatDate(iso, lang) {
  const d = new Date(`${iso}T12:00:00Z`);
  return new Intl.DateTimeFormat(LOCALES[lang] || 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
}

/** Find a post's blog.items entry by slug (Markdown cards live on ctx.blogItems when present). */
export function postMeta(ctx, slug) {
  return (ctx.blogItems ?? ctx.t.blog.items).find((i) => i.slug === slug);
}

/** "← Back to Blog · Education · 26 November 2026 · 4 min read" bar under an article's hero. */
export function articleBar(ctx, slug) {
  const b = ctx.t.pages.blog;
  const m = postMeta(ctx, slug);
  return `
    <div class="container narrow article-bar">
      <a class="article-bar__back" href="${ctx.href('blog')}">${icon('arrow', 'icon-back')}${b.backToBlog}</a>
      ${m ? `<span class="article-bar__meta"><span class="tag">${escapeHtml(m.tag)}</span> <time datetime="${m.date}">${formatDate(m.date, ctx.lang)}</time> · <span dir="auto">${m.minutes} ${b.minRead}</span></span>` : ''}
    </div>`;
}
