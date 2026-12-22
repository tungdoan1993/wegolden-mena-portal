import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { dubaiDate } from '../src/blog/dates.js';
import { parseFrontMatter } from '../src/blog/yaml.js';
import { BlogBuildError, loadArticles, stripDuplicateTagParagraph } from '../src/blog/load.js';
import { renderMarkdown } from '../src/blog/markdown.js';
import { articleDocumentTitle } from '../src/blog/title.js';
import { build } from '../build.js';

const ROOT = join(import.meta.dirname, '..');
const FIXTURE = join(ROOT, 'tools/fixtures/blog');
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const DUBAI_28 = new Date('2026-11-28T12:00:00+04:00');

function tempRoot() {
  return mkdtempSync(join(tmpdir(), 'wg-blog-'));
}

/** Build a reward figure at runtime so the test source does not contain the hashed amount. */
function reward(whole, fraction) {
  return `$${whole},${fraction}`;
}

function article(dir, { slug, lang = 'en', date = '2026-11-20', title = 'Sample title', description = 'A short description for the sample article.', body = 'Hello.\n', extra = '' }) {
  const folder = join(dir, slug);
  mkdirSync(folder, { recursive: true });
  writeFileSync(
    join(folder, `${lang}.md`),
    `---
title: ${title}
slug: ${slug}
lang: ${lang}
date: ${date}
description: ${description}
excerpt: A short excerpt.
category: forex-basics
tag: Education
minutes: 3
${extra}---
${body}`,
  );
  return folder;
}

test('hashtags front matter parses as an optional list and is rendered once', async () => {
  const { data } = parseFrontMatter(`---
tag: Education
hashtags: ["#WeGolden", "#WeGoldenMENA"]  # optional
---
Body
`);
  assert.deepEqual(data.hashtags, ['#WeGolden', '#WeGoldenMENA']);
  assert.equal(data.tag, 'Education');
  const absent = parseFrontMatter('---\ntag: Education\n---\nBody\n');
  assert.equal(absent.data.hashtags, undefined);
  assert.equal(parseFrontMatter('---\ntitle: "[Draft]"\n---\nBody\n').data.title, '[Draft]');
  assert.equal(parseFrontMatter('---\ntitle: [Draft]\n---\nBody\n').data.title, '[Draft]');

  const tags = ['#WeGolden', '#WeGoldenMENA'];
  const warning = 'Trading forex and CFDs on margin carries a high level of risk.';
  const warningAr = 'ينطوي التداول على مستوى عالٍ من المخاطر.';
  assert.equal(
    stripDuplicateTagParagraph(`${warning}\n\nTags: #WeGolden #WeGoldenMENA\n`, tags),
    `${warning}\n`,
  );
  assert.equal(
    stripDuplicateTagParagraph(`${warningAr}\n\nالوسوم: #WeGolden #WeGoldenMENA\n`, tags),
    `${warningAr}\n`,
  );
  assert.match(stripDuplicateTagParagraph(`${warning}\n\nTags: #Other\n`, tags), /Tags: #Other/);
  assert.match(stripDuplicateTagParagraph(`${warning}\n\nTags: #WeGolden #WeGoldenMENA\n`, []), /Tags: #WeGolden/);

  const dir = tempRoot();
  const line = 'hashtags: ["#WeGolden", "#WeGoldenMENA"]\n';
  article(dir, {
    slug: 'tag-once',
    extra: line,
    body: `${warning}\n\nTags: #WeGolden #WeGoldenMENA\n`,
  });
  article(dir, {
    slug: 'tag-once',
    lang: 'ar',
    title: 'عنوان تجريبي',
    description: 'وصف قصير للمقال التجريبي عن الوسوم.',
    extra: line,
    body: `${warningAr}\n\nالوسوم: #WeGolden #WeGoldenMENA\n`,
  });
  article(dir, {
    slug: 'tag-keep',
    extra: line,
    body: `${warning}\n\nTags: #SomethingElse\n`,
  });
  article(dir, {
    slug: 'tag-body-only',
    body: `${warning}\n\nTags: #WeGolden #WeGoldenMENA\n`,
  });
  article(dir, {
    slug: 'tag-block',
    extra: 'hashtags:\n  - "#WeGolden"\n  - "#WeGoldenMENA"\n',
    body: `${warning}\n\nTags: #WeGolden #WeGoldenMENA\n`,
  });

  const built = await build({ out: join(dir, 'out'), now: DUBAI_28, contentRoots: [dir], root: ROOT });
  const bySlug = Object.fromEntries(built.articles.map((item) => [item.slug, item]));
  assert.deepEqual(bySlug['tag-once'].byLang.en.hashtags, tags);
  assert.deepEqual(bySlug['tag-block'].byLang.en.hashtags, tags);
  assert.deepEqual(bySlug['tag-body-only'].byLang.en.hashtags, []);

  const en = readFileSync(join(built.dist, 'en/tag-once.html'), 'utf8');
  const ar = readFileSync(join(built.dist, 'ar/tag-once.html'), 'utf8');
  const tagHtml = '<p class="article-hashtags"><span dir="ltr">#WeGolden #WeGoldenMENA</span></p>';
  for (const html of [en, ar]) {
    assert.equal(html.split(tagHtml).length - 1, 1);
    assert.equal(html.split('<meta property="article:tag" content="#WeGolden">').length - 1, 1);
    assert.equal(html.split('<meta property="article:tag" content="#WeGoldenMENA">').length - 1, 1);
    assert.doesNotMatch(html, /<h[1-6][^>]*>[^<]*#WeGolden/);
    assert.doesNotMatch(html, /<a [^>]*>[^<]*#WeGolden/);
  }
  assert.match(en, /<html lang="en" dir="ltr">/);
  assert.match(ar, /<html lang="ar" dir="rtl">/);
  assert.match(en, new RegExp(warning));
  assert.match(ar, new RegExp(warningAr));
  assert.doesNotMatch(en, /Tags:/);
  assert.doesNotMatch(ar, /الوسوم:/);
  const bodyEn = en.slice(en.indexOf('<body'), en.indexOf('</body>'));
  assert.equal(bodyEn.match(/#WeGolden(?!MENA)/g).length, 1);
  assert.equal(bodyEn.match(/#WeGoldenMENA/g).length, 1);

  const keep = readFileSync(join(built.dist, 'en/tag-keep.html'), 'utf8');
  assert.match(keep, /<p>Tags: #SomethingElse<\/p>/);
  assert.match(keep, new RegExp(tagHtml.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  const bodyOnly = readFileSync(join(built.dist, 'en/tag-body-only.html'), 'utf8');
  assert.match(bodyOnly, /<p>Tags: #WeGolden #WeGoldenMENA<\/p>/);
  assert.doesNotMatch(bodyOnly, /article-hashtags/);
  assert.doesNotMatch(bodyOnly, /article:tag/);
  const block = readFileSync(join(built.dist, 'en/tag-block.html'), 'utf8');
  assert.match(block, new RegExp(tagHtml.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(block, /Tags:/);

  article(dir, { slug: 'tag-bad', extra: 'hashtags: "#WeGolden"\n' });
  assert.throws(
    () => loadArticles({ roots: [dir], root: ROOT, reservedSlugs: [], now: DUBAI_28 }),
    (error) => {
      assert.ok(error instanceof BlogBuildError);
      assert.match(error.message, /tag-bad\/en\.md: hashtags must be a list/);
      return true;
    },
  );
  rmSync(dir, { recursive: true, force: true });
});

test('front matter keeps values when a README-style comment follows them', () => {
  const { data } = parseFrontMatter(`---
slug: how-to-read-a-spread    # same as the folder
category: forex-basics        # forex-basics | broker-comparison | wegolden | trading-techniques
minutes: 4
---
Body
`);
  assert.equal(data.slug, 'how-to-read-a-spread');
  assert.equal(data.category, 'forex-basics');
  assert.equal(data.minutes, 4);
});

test('meta_title is the document title verbatim and cannot exceed 60 characters', async () => {
  const dir = tempRoot();
  const exact = 'M'.repeat(60);
  const longTitle = 'A much longer article title that would not fit with a suffix';
  article(dir, { slug: 'meta-title-ok', title: longTitle, extra: `meta_title: "${exact}"\n` });
  const built = await build({ out: join(dir, 'out'), now: DUBAI_28, contentRoots: [dir], root: ROOT });
  const html = readFileSync(join(built.dist, 'en/meta-title-ok.html'), 'utf8');
  assert.match(html, new RegExp(`<title>${exact}</title>`));
  assert.match(html, new RegExp(`property="og:title" content="${longTitle}"`));
  assert.match(html, new RegExp(`<h1>${longTitle}</h1>`));
  assert.doesNotMatch(html, /\| WeGolden/);
  article(dir, { slug: 'meta-title-long', extra: `meta_title: "${'N'.repeat(61)}"\n` });
  assert.throws(
    () => loadArticles({ roots: [dir], root: ROOT, reservedSlugs: [], now: DUBAI_28 }),
    (error) => {
      assert.ok(error instanceof BlogBuildError);
      assert.match(error.message, /meta-title-long\/en\.md: meta_title is 61 characters \(maximum 60\)/);
      return true;
    },
  );
  rmSync(dir, { recursive: true, force: true });
});

test('document title keeps a short WeGolden suffix only within 60 characters', () => {
  const short = 'How to read a forex spread';
  assert.equal(articleDocumentTitle(short), `${short} | WeGolden`);
  assert.equal([...articleDocumentTitle('a'.repeat(49))].length, 60);
  assert.equal(articleDocumentTitle('a'.repeat(49)), `${'a'.repeat(49)} | WeGolden`);
  assert.equal(articleDocumentTitle('a'.repeat(50)), 'a'.repeat(50));
  assert.equal(articleDocumentTitle('م'.repeat(50)), 'م'.repeat(50));
});

test('Asia/Dubai date rolls at midnight, not at UTC midnight', () => {
  assert.equal(dubaiDate(new Date('2026-11-29T19:59:00Z')), '2026-11-29');
  assert.equal(dubaiDate(new Date('2026-11-29T20:15:00Z')), '2026-11-30');
  assert.equal(dubaiDate(DUBAI_28), '2026-11-28');
});

test('markdown escapes raw HTML and javascript links', () => {
  const html = renderMarkdown('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[click](javascript:alert(1))');
  assert.doesNotMatch(html, /<script/i);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /javascript:/i);
  assert.match(html, /click/);
});

test('markdown headings keep ## as h2 and ### as h3, and clamp # to h2', () => {
  const html = renderMarkdown('# Title\n\n## Section\n\n### Subsection\n\n#### Detail\n');
  assert.equal(html, '<h2>Title</h2>\n<h2>Section</h2>\n<h3>Subsection</h3>\n<h4>Detail</h4>');
  assert.doesNotMatch(html, /<h1[\s>]/);
});

test('fixture article loads in English and Arabic only', () => {
  const { articles, skipped } = loadArticles({
    roots: [FIXTURE],
    root: ROOT,
    reservedSlugs: ['blog', 'forex-bonus'],
    now: DUBAI_28,
  });
  assert.equal(skipped.length, 0);
  assert.equal(articles.length, 1);
  assert.deepEqual(Object.keys(articles[0].byLang).sort(), ['ar', 'en']);
  const en = articles[0].byLang.en;
  assert.equal(en.slug, 'how-to-read-a-spread');
  assert.equal(en.hero.width, 960);
  assert.equal(en.hero.height, 540);
  assert.match(en.html, /<h2>Bid and ask<\/h2>/);
  assert.match(en.html, /<strong>spread<\/strong>/);
  assert.match(en.html, /<em>buy<\/em>/);
  assert.match(en.html, /<li><strong>Bid<\/strong>/);
  assert.match(en.html, /<th scope="col">Quote<\/th>/);
  assert.match(en.html, /loading="lazy"/);
  assert.match(en.html, /width="640" height="360"/);
  assert.match(en.html, /href="https:\/\/www\.bis\.org\/statistics\/rpfx19\.htm"/);
  assert.doesNotMatch(en.html, /<script/i);
  assert.equal(en.sources[0].accessed, '2026-11-18');
});

test('validation reports front matter, slugs, images, description length, and confidential text without the match', () => {
  const dir = tempRoot();
  article(dir, { slug: 'missing-title', title: '', description: 'Fine.' });
  writeFileSync(join(dir, 'missing-title', 'en.md'), '---\nslug: missing-title\nlang: en\n---\nBody\n');
  article(dir, { slug: 'bad-slug', extra: '' });
  writeFileSync(
    join(dir, 'bad-slug', 'en.md'),
    readFileSync(join(dir, 'bad-slug', 'en.md'), 'utf8').replace('slug: bad-slug', 'slug: other-name'),
  );
  article(dir, { slug: 'long-description', description: 'x'.repeat(161) });
  article(dir, {
    slug: 'broken-image',
    extra: 'hero: images/missing.png\n',
    body: 'See ![chart](images/nope.png).\n',
  });
  article(dir, { slug: 'secret-reward', body: `The published page must not show ${reward(6, 250)} anywhere.\n` });
  const other = tempRoot();
  article(dir, { slug: 'same-name' });
  article(other, { slug: 'same-name' });

  assert.throws(
    () => loadArticles({ roots: [dir, other], root: ROOT, reservedSlugs: ['blog'], now: DUBAI_28 }),
    (error) => {
      assert.ok(error instanceof BlogBuildError);
      const message = error.message;
      assert.match(message, /missing-title\/en\.md: missing required front matter: title/);
      assert.match(message, /bad-slug\/en\.md: slug "other-name" does not match folder "bad-slug"/);
      assert.match(message, /long-description\/en\.md: description is 161 characters \(maximum 160\)/);
      assert.match(message, /broken-image\/en\.md: local image not found: images\/missing\.png/);
      assert.match(message, /broken-image\/en\.md: local image not found: images\/nope\.png/);
      assert.match(message, /secret-reward\/en\.md: article text matches a confidential reward figure/);
      assert.match(message, /duplicate slug "same-name"/);
      assert.doesNotMatch(message, /\$\d/);
      return true;
    },
  );
  rmSync(dir, { recursive: true, force: true });
  rmSync(other, { recursive: true, force: true });
});

test('a post dated 2026-11-30 is not published before that date in Asia/Dubai', async () => {
  const dir = tempRoot();
  const folder = article(dir, {
    slug: 'opening-week',
    date: '2026-11-30',
    title: 'Opening week notes',
    description: 'Notes prepared for publication on 30 November 2026.',
    extra: 'hero: images/dot.png\n',
    body: 'Ready when the Dubai date arrives.\n\n![dot](images/dot.png)\n',
  });
  mkdirSync(join(folder, 'images'), { recursive: true });
  writeFileSync(join(folder, 'images/dot.png'), PNG);

  const early = await build({ out: join(dir, 'early'), now: DUBAI_28, contentRoots: [dir], root: ROOT });
  assert.equal(early.articles.length, 0);
  assert.equal(early.skipped.some((item) => item.slug === 'opening-week' && item.date === '2026-11-30'), true);
  assert.equal(exists(join(early.dist, 'en/opening-week.html')), false);
  const earlyBlog = readFileSync(join(early.dist, 'en/blog.html'), 'utf8');
  const earlyMap = readFileSync(join(early.dist, 'sitemap.xml'), 'utf8');
  assert.doesNotMatch(earlyBlog, /opening-week/);
  assert.doesNotMatch(earlyMap, /opening-week/);
  assert.equal(exists(join(early.dist, 'blog/opening-week/dot.png')), false);

  const eve = await build({
    out: join(dir, 'eve'),
    drafts: true,
    now: new Date('2026-11-29T19:59:00Z'),
    contentRoots: [dir],
    root: ROOT,
  });
  assert.equal(eve.articles.length, 0);

  const day = await build({
    out: join(dir, 'day'),
    now: new Date('2026-11-29T20:15:00Z'),
    contentRoots: [dir],
    root: ROOT,
  });
  assert.equal(day.articles.length, 1);
  const html = readFileSync(join(day.dist, 'en/opening-week.html'), 'utf8');
  assert.match(html, /<title>Opening week notes \| WeGolden<\/title>/);
  assert.match(html, /property="og:title" content="Opening week notes"/);
  assert.doesNotMatch(html, /property="og:title" content="Opening week notes \|/);
  assert.match(earlyBlog, /forex-bonus\.html/);
  rmSync(dir, { recursive: true, force: true });
});

function exists(path) {
  try {
    readFileSync(path);
    return true;
  } catch {
    return false;
  }
}

test('published markdown articles keep one h1 and do not skip heading levels', async () => {
  const out = tempRoot();
  await build({ out, now: new Date('2026-12-21T12:00:00+04:00'), root: ROOT });
  const files = [];
  for (const lang of ['en', 'ar']) {
    for (const name of readdirSync(join(out, lang))) {
      if (!name.endsWith('.html')) continue;
      const html = readFileSync(join(out, lang, name), 'utf8');
      if (html.includes('article-body')) files.push([`${lang}/${name}`, html]);
    }
  }
  assert.ok(files.length >= 20, `expected published markdown articles, got ${files.length}`);
  for (const [name, html] of files) {
    const levels = [...html.matchAll(/<h([1-6])\b/g)].map((match) => Number(match[1]));
    assert.equal(levels.filter((level) => level === 1).length, 1, `${name} h1 count`);
    assert.equal(levels[0], 1, `${name} starts with h1`);
    for (let i = 1; i < levels.length; i++) {
      assert.ok(levels[i] <= levels[i - 1] + 1, `${name} skips from h${levels[i - 1]} to h${levels[i]}`);
    }
    const body = html.slice(html.indexOf('article-body'), html.indexOf('id="sources"') === -1 ? html.indexOf('</article>') : html.indexOf('id="sources"'));
    assert.match(body, /<h2>/, `${name} body has h2`);
    assert.doesNotMatch(body, /<h1[\s>]/, `${name} body has no h1`);
    assert.match(html, /class="article-hero"[^>]*fetchpriority="high"/, `${name} hero priority`);
  }
  rmSync(out, { recursive: true, force: true });
});

test('production build keeps the forex-bonus article and does not publish the fixture', async () => {
  const out = tempRoot();
  await build({ out, now: DUBAI_28, root: ROOT });
  const forex = readFileSync(join(out, 'en/forex-bonus.html'), 'utf8');
  assert.match(forex, /<title>What matters most when looking at a Forex bonus \| WeGolden<\/title>/);
  assert.match(forex, /<meta name="description" content="Four checks that matter more than the headline percentage/);
  assert.match(forex, /property="og:title" content="What matters most when looking at a Forex bonus"/);
  assert.match(forex, /name="twitter:description" content="Four checks that matter more than the headline percentage/);
  assert.match(forex, /hreflang="x-default" href="https:\/\/wegoldenpartners.com\/en\/forex-bonus.html"/);
  assert.match(forex, /https:\/\/t\.me\/wegoldenmena/);
  assert.match(forex, /hreflang="fa"/);
  assert.match(forex, /Does the bonus add to your margin/);
  assert.match(forex, /20% Tradable Bonus terms/);
  assert.match(forex, /href="https:\/\/wegolden\.com\/20-tradable-bonus\/"/);
  assert.match(forex, /cannot be used to cover losses or drawdown/);
  assert.match(forex, /20% Tradable Bonus/);
  assert.doesNotMatch(forex, /20% and 100% bonuses are non-tradable/i);
  assert.doesNotMatch(forex, /20% non-tradable/i);
  assert.equal(exists(join(out, 'en/how-to-read-a-spread.html')), false);
  assert.match(readFileSync(join(out, 'en/blog.html'), 'utf8'), /forex-bonus\.html/);
  const sitemap = readFileSync(join(out, 'sitemap.xml'), 'utf8');
  assert.doesNotMatch(sitemap, /how-to-read-a-spread/);
  assert.match(sitemap, /<loc>https:\/\/wegoldenpartners.com\/en\/forex-bonus.html<\/loc>\n(?:.*\n)*?    <xhtml:link rel="alternate" hreflang="x-default" href="https:\/\/wegoldenpartners.com\/en\/forex-bonus.html"\/>/);
  rmSync(out, { recursive: true, force: true });
});

test('draft fixture renders English and Arabic, with per-article meta and no Farsi page', async () => {
  const out = tempRoot();
  await build({ out, drafts: true, now: DUBAI_28, root: ROOT });
  const en = readFileSync(join(out, 'en/how-to-read-a-spread.html'), 'utf8');
  const ar = readFileSync(join(out, 'ar/how-to-read-a-spread.html'), 'utf8');
  const description = 'A plain-language look at the bid-ask spread, why it is a trading cost, and what to check before a first trade.';
  assert.match(en, /<html lang="en" dir="ltr">/);
  assert.match(ar, /<html lang="ar" dir="rtl">/);
  assert.match(en, new RegExp(`<title>How to read a forex spread \\| WeGolden</title>`));
  assert.match(en, /property="og:title" content="How to read a forex spread"/);
  assert.doesNotMatch(en, /property="og:title" content="How to read a forex spread \|/);
  assert.doesNotMatch(en, /property="og:title" content="How to read a forex spread —/);
  for (const tag of [
    `<meta name="description" content="${description}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta name="twitter:description" content="${description}">`,
  ]) {
    assert.ok(en.includes(tag), tag);
  }
  assert.doesNotMatch(en, /partner program for IBs/);
  assert.match(en, /hreflang="en"/);
  assert.match(en, /hreflang="ar"/);
  assert.doesNotMatch(en, /hreflang="fa"/);
  assert.match(en, /hreflang="x-default" href="https:\/\/wegoldenpartners.com\/en\/how-to-read-a-spread.html"/);
  assert.match(en, /rel="canonical" href="https:\/\/wegoldenpartners.com\/en\/how-to-read-a-spread.html"/);
  assert.match(en, /"@type":"BlogPosting"/);
  assert.doesNotMatch(en, /"@type":"Article"/);
  assert.ok(
    en.includes(
      `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; base-uri 'self'; object-src 'none'; script-src 'self' https://static.cloudflareinsights.com https://*.hs-scripts.com https://*.usemessages.com https://*.hs-analytics.net https://*.hs-banner.com https://*.hscollectedforms.net https://*.hsforms.net https://static.hsappstatic.net; style-src 'self' https://fonts.googleapis.com https://*.hsforms.net https://*.usemessages.com https://static.hsappstatic.net; style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.hsforms.net https://*.usemessages.com https://static.hsappstatic.net; style-src-attr 'unsafe-inline'; font-src 'self' https://fonts.gstatic.com https://static.hsappstatic.net https://*.hubspotusercontent-na1.net https://*.hubspotusercontent-na2.net; img-src 'self' data: blob: https://*.hubspot.com https://*.hsforms.com https://*.hubspotusercontent-na1.net https://*.hubspotusercontent-na2.net https://*.hubspotusercontent00.net https://*.hubspotusercontent10.net https://*.hubspotusercontent20.net https://*.hubspotusercontent30.net https://*.hubspotusercontent40.net; connect-src 'self' https://api.hsforms.com https://cloudflareinsights.com https://*.hubspot.com https://*.hubapi.com https://*.hsforms.com https://*.usemessages.com https://*.hs-analytics.net https://*.hs-banner.com https://*.hscollectedforms.net wss://*.usemessages.com wss://*.hubspot.com; frame-src 'self' https://www.linkedin.com https://www.youtube-nocookie.com https://*.hubspot.com https://*.usemessages.com https://*.hsforms.net https://*.hsforms.com; form-action 'self' https://*.hsforms.com https://*.hubspot.com; worker-src 'none'; manifest-src 'self'">`,
    ),
  );
  assert.match(en, /name="referrer" content="strict-origin-when-cross-origin"/);
  assert.match(en, /class="article-hero"/);
  assert.match(en, /width="960" height="540"/);
  assert.match(en, /loading="lazy"/);
  assert.match(en, /id="sources"/);
  assert.match(en, /Risk warning/);
  assert.match(en, /href="blog.html"[^>]*aria-current="page"/);
  assert.doesNotMatch(en, /class="article-hero"[^>]*loading="lazy"/);
  assert.match(en, /class="article-hero"[^>]*fetchpriority="high"/);
  assert.match(en, /<h2>Bid and ask<\/h2>/);
  assert.doesNotMatch(en, /<h1>[\s\S]*<h1>/);

  assert.match(ar, /كيف تقرأ سبريد الفوركس \| WeGolden/);
  assert.match(ar, /property="og:title" content="كيف تقرأ سبريد الفوركس"/);
  assert.match(ar, /name="description" content="شرح مبسّط للسبريد/);
  assert.match(ar, /name="twitter:description" content="شرح مبسّط للسبريد/);
  assert.match(ar, /تحذير من المخاطر/);
  assert.match(ar, /href="\.\.\/en\/how-to-read-a-spread.html"/);
  assert.doesNotMatch(ar, /href="\.\.\/fa\/how-to-read-a-spread.html"/);
  assert.doesNotMatch(ar, /hreflang="fa"/);
  assert.equal(exists(join(out, 'fa/how-to-read-a-spread.html')), false);

  const enBlog = readFileSync(join(out, 'en/blog.html'), 'utf8');
  const faBlog = readFileSync(join(out, 'fa/blog.html'), 'utf8');
  assert.ok(enBlog.indexOf('forex-bonus.html') < enBlog.indexOf('how-to-read-a-spread.html'));
  assert.match(enBlog, /How to read a forex spread/);
  assert.doesNotMatch(faBlog, /how-to-read-a-spread/);

  const sitemap = readFileSync(join(out, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /en\/how-to-read-a-spread.html/);
  assert.match(sitemap, /ar\/how-to-read-a-spread.html/);
  assert.doesNotMatch(sitemap, /fa\/how-to-read-a-spread.html/);
  assert.match(sitemap, /hreflang="x-default" href="https:\/\/wegoldenpartners.com\/en\/how-to-read-a-spread.html"/);
  assert.equal(exists(join(out, 'blog/how-to-read-a-spread/spread-hero.png')), true);
  assert.equal(exists(join(out, 'blog/how-to-read-a-spread/spread-diagram.png')), true);
  rmSync(out, { recursive: true, force: true });
});

test('quoted description is shared by meta, Open Graph, and Twitter', async () => {
  const dir = tempRoot();
  article(dir, {
    slug: 'fees-note',
    title: 'a'.repeat(70),
    description: 'Say "hello" & goodbye in this short note.',
  });
  const built = await build({ out: join(dir, 'out'), now: DUBAI_28, contentRoots: [dir], root: ROOT });
  const html = readFileSync(join(built.dist, 'en/fees-note.html'), 'utf8');
  const encoded = 'Say &quot;hello&quot; &amp; goodbye in this short note.';
  assert.equal(html.includes(`<title>${'a'.repeat(70)}</title>`), true);
  assert.doesNotMatch(html, /<title>[^<]*\| WeGolden<\/title>/);
  assert.match(html, new RegExp(`property="og:title" content="${'a'.repeat(70)}"`));
  for (const attr of ['name="description"', 'property="og:description"', 'name="twitter:description"']) {
    assert.match(html, new RegExp(`<meta ${attr} content="${encoded}">`));
  }
  rmSync(dir, { recursive: true, force: true });
});

test('CLI exits 1 for an invalid draft and does not print a confidential match', () => {
  const bad = join(FIXTURE, 'cli-invalid');
  mkdirSync(bad, { recursive: true });
  writeFileSync(
    join(bad, 'en.md'),
    `---
title: Broken slug
slug: not-the-folder
lang: en
date: 2026-11-20
description: A draft used only to prove the build fails clearly.
excerpt: Unused.
category: forex-basics
tag: Education
minutes: 2
---
The slug above does not match the folder.
`,
  );
  const leaked = join(FIXTURE, 'cli-secret');
  mkdirSync(leaked, { recursive: true });
  writeFileSync(
    join(leaked, 'en.md'),
    `---
title: Secret
slug: cli-secret
lang: en
date: 2026-11-20
description: This draft is invalid because of a private figure.
excerpt: Unused.
category: forex-basics
tag: Education
minutes: 2
---
Reward figure ${reward(8, 100)} must stay out of the log.
`,
  );
  const out = tempRoot();
  try {
    const result = spawnSync(process.execPath, ['build.js', '--drafts', '--out', out], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /cli-invalid\/en\.md: slug "not-the-folder" does not match folder "cli-invalid"/);
    assert.match(result.stderr, /cli-secret\/en\.md: article text matches a confidential reward figure/);
    assert.doesNotMatch(result.stderr, /\$\d/);
    assert.doesNotMatch(result.stdout, /\$\d/);
  } finally {
    rmSync(bad, { recursive: true, force: true });
    rmSync(leaked, { recursive: true, force: true });
    rmSync(out, { recursive: true, force: true });
  }
});
