import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { containsConfidential } from './confidential.js';
import { dubaiDate } from './dates.js';
import { charLength } from './title.js';
import { resolveImage } from './images.js';
import { markdownImageSrcs, renderMarkdown } from './markdown.js';
import { parseFrontMatter } from './yaml.js';

const LANGS = ['en', 'ar', 'fa'];
const REQUIRED = ['title', 'slug', 'lang', 'date', 'description', 'excerpt', 'category', 'tag', 'minutes'];
const CATEGORIES = new Set(['forex-basics', 'broker-comparison', 'wegolden', 'trading-techniques']);
const DESCRIPTION_LIMIT = 160;

export class BlogBuildError extends Error {
  constructor(errors) {
    super(`Blog build failed:\n${errors.map((error) => `- ${error}`).join('\n')}`);
    this.name = 'BlogBuildError';
    this.errors = errors;
  }
}

function displayPath(root, file) {
  const rel = relative(root, file);
  return rel.startsWith('..') || rel === '' ? file : rel;
}

function asString(value) {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

function asInt(value) {
  if (typeof value === 'number' && Number.isInteger(value)) return value;
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

const TAG_LINE = /^(?:Tags:|الوسوم:)\s*(.*)$/;

/**
 * Drop a final body paragraph that only repeats the hashtags field
 * (`Tags: #WeGolden #WeGoldenMENA` or `الوسوم: …`). Any other closing line stays.
 */
export function stripDuplicateTagParagraph(body, hashtags) {
  if (!Array.isArray(hashtags) || hashtags.length === 0) return body;
  const text = String(body).replace(/\r\n/g, '\n');
  const lines = text.split('\n');
  let end = lines.length;
  while (end > 0 && lines[end - 1].trim() === '') end--;
  if (end === 0) return body;
  let start = end;
  while (start > 0 && lines[start - 1].trim() !== '') start--;
  const paragraph = lines.slice(start, end).map((line) => line.trim()).filter(Boolean);
  if (paragraph.length !== 1) return body;
  const label = TAG_LINE.exec(paragraph[0]);
  if (!label) return body;
  const found = label[1].split(/\s+/).filter(Boolean);
  if (found.length !== hashtags.length || found.some((tag, index) => tag !== hashtags[index])) return body;
  let cut = start;
  while (cut > 0 && lines[cut - 1].trim() === '') cut--;
  const kept = lines.slice(0, cut).join('\n');
  return kept === '' ? '' : `${kept}\n`;
}

function readHashtags(data, where, errors) {
  if (data.hashtags == null || data.hashtags === '') return [];
  if (!Array.isArray(data.hashtags)) {
    errors.push(`${where}: hashtags must be a list`);
    return [];
  }
  const hashtags = [];
  data.hashtags.forEach((item, index) => {
    if (typeof item !== 'string' || item.trim() === '') {
      errors.push(`${where}: hashtags[${index}] must be text`);
      return;
    }
    hashtags.push(item.trim());
  });
  return hashtags;
}

function isIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function publicSrc(slug, file) {
  return `../blog/${slug}/${file}`;
}

function readDoc({ file, lang, folder, slugDir, imagesDir, reserved, root }) {
  const where = displayPath(root, file);
  const errors = [];
  const raw = readFileSync(file, 'utf8');
  if (containsConfidential(raw)) {
    return { errors: [`${where}: article text matches a confidential reward figure`] };
  }

  let parsed;
  try {
    parsed = parseFrontMatter(raw);
  } catch (error) {
    return { errors: [`${where}: ${error.message}`] };
  }

  const data = parsed.data ?? {};
  const missing = REQUIRED.filter((key) => data[key] === undefined || data[key] === null || data[key] === '');
  if (missing.length) errors.push(`${where}: missing required front matter: ${missing.join(', ')}`);

  const title = asString(data.title);
  const slug = asString(data.slug);
  const docLang = asString(data.lang);
  const date = asString(data.date);
  const description = asString(data.description);
  const excerpt = asString(data.excerpt);
  const category = asString(data.category);
  const tag = asString(data.tag);
  const hashtags = readHashtags(data, where, errors);
  const minutes = asInt(data.minutes);
  let metaTitle = null;
  if (data.meta_title != null && data.meta_title !== '') {
    metaTitle = asString(data.meta_title);
    if (!metaTitle) errors.push(`${where}: meta_title must be text`);
    else if (charLength(metaTitle) > 60) errors.push(`${where}: meta_title is ${charLength(metaTitle)} characters (maximum 60)`);
  }

  if (!missing.includes('slug')) {
    if (slug !== slugDir) errors.push(`${where}: slug "${slug}" does not match folder "${slugDir}"`);
    else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) errors.push(`${where}: slug must be lowercase words separated by hyphens`);
    if (reserved.has(slug)) errors.push(`${where}: slug "${slug}" is already a site page`);
  }
  if (!missing.includes('lang') && docLang !== lang) errors.push(`${where}: lang is "${docLang}" but the file is ${lang}.md`);
  if (!missing.includes('date') && !isIsoDate(date)) errors.push(`${where}: date must be YYYY-MM-DD`);
  if (!missing.includes('description')) {
    const length = [...description].length;
    if (length > DESCRIPTION_LIMIT) errors.push(`${where}: description is ${length} characters (maximum ${DESCRIPTION_LIMIT})`);
  }
  if (!missing.includes('category') && !CATEGORIES.has(category)) {
    errors.push(`${where}: category must be one of: ${[...CATEGORIES].join(', ')}`);
  }
  if (!missing.includes('minutes') && (minutes === null || minutes < 1)) {
    errors.push(`${where}: minutes must be a positive whole number`);
  }
  if (!missing.includes('title') && title === null) errors.push(`${where}: title must be text`);
  if (!missing.includes('excerpt') && excerpt === null) errors.push(`${where}: excerpt must be text`);
  if (!missing.includes('tag') && tag === null) errors.push(`${where}: tag must be text`);

  let sources = [];
  if (data.sources != null) {
    if (!Array.isArray(data.sources)) errors.push(`${where}: sources must be a list`);
    else {
      sources = data.sources.map((source, index) => {
        const label = `sources[${index}]`;
        if (!source || typeof source !== 'object' || Array.isArray(source)) {
          errors.push(`${where}: ${label} must be a mapping with title and url`);
          return null;
        }
        const sourceTitle = asString(source.title);
        const url = asString(source.url);
        const accessed = source.accessed == null || source.accessed === '' ? '' : asString(source.accessed);
        if (!sourceTitle) errors.push(`${where}: ${label} is missing title`);
        if (!url || !/^https?:\/\//i.test(url)) errors.push(`${where}: ${label} url must start with http:// or https://`);
        if (accessed && !isIsoDate(accessed)) errors.push(`${where}: ${label} accessed must be YYYY-MM-DD`);
        return sourceTitle && url ? { title: sourceTitle, url, accessed } : null;
      });
      sources = sources.filter(Boolean);
    }
  }

  const imageMap = new Map();
  const refs = [];
  if (data.hero != null && data.hero !== '') {
    const heroSrc = asString(data.hero);
    if (!heroSrc) errors.push(`${where}: hero must be a local image path`);
    else refs.push(heroSrc);
  }
  for (const src of markdownImageSrcs(parsed.body)) refs.push(src);

  let hero = null;
  const seen = new Set();
  for (const src of refs) {
    if (seen.has(src)) continue;
    seen.add(src);
    try {
      const image = resolveImage(src, imagesDir);
      if (src === asString(data.hero)) {
        if (image.external) errors.push(`${where}: hero must be a file under images/`);
        else {
          hero = {
            src: publicSrc(slugDir, image.file),
            file: image.file,
            width: image.width,
            height: image.height,
            alt: asString(data.hero_alt) ?? '',
          };
        }
      }
      if (!image.external) imageMap.set(src, { src: publicSrc(slugDir, image.file), width: image.width, height: image.height });
      else imageMap.set(src, { src: image.src, width: null, height: null });
    } catch (error) {
      errors.push(`${where}: ${error.message}: ${error.src ?? src}`);
    }
  }

  if (errors.length) return { errors };

  const body = stripDuplicateTagParagraph(parsed.body, hashtags);
  const html = renderMarkdown(body, imageMap);
  if (containsConfidential(html)) {
    return { errors: [`${where}: article text matches a confidential reward figure`] };
  }

  return {
    errors: [],
    doc: {
      file,
      folder,
      imagesDir,
      slug: slug,
      lang,
      title,
      date,
      description,
      excerpt,
      category,
      tag,
      hashtags,
      minutes,
      metaTitle,
      hero,
      sources,
      html,
    },
  };
}

/**
 * Load every article under the given roots.
 * Future dates (Asia/Dubai) are omitted from `articles` and listed in `skipped`.
 * Validation failures throw BlogBuildError and do not include the matched confidential text.
 */
export function loadArticles({ roots, root, reservedSlugs, now = new Date() }) {
  const reserved = new Set(reservedSlugs);
  const today = dubaiDate(now);
  const errors = [];
  const docs = [];

  for (const contentRoot of roots) {
    if (!existsSync(contentRoot)) continue;
    const folders = readdirSync(contentRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
      .map((entry) => join(contentRoot, entry.name));
    for (const folder of folders) {
      const slugDir = basename(folder);
      const imagesDir = join(folder, 'images');
      for (const lang of LANGS) {
        const file = join(folder, `${lang}.md`);
        if (!existsSync(file)) continue;
        const result = readDoc({ file, lang, folder, slugDir, imagesDir, reserved, root });
        errors.push(...result.errors);
        if (result.doc) docs.push(result.doc);
      }
    }
  }

  const groups = new Map();
  for (const doc of docs) {
    const group = groups.get(doc.slug) ?? { slug: doc.slug, folders: new Set(), imagesDir: doc.imagesDir, docs: [] };
    group.folders.add(doc.folder);
    group.docs.push(doc);
    groups.set(doc.slug, group);
  }
  for (const group of groups.values()) {
    if (group.folders.size > 1) {
      const places = [...group.folders].map((folder) => displayPath(root, folder)).join(' and ');
      errors.push(`duplicate slug "${group.slug}" in ${places}`);
    }
  }
  if (errors.length) throw new BlogBuildError(errors);

  const articles = [];
  const skipped = [];
  for (const group of groups.values()) {
    const byLang = {};
    for (const doc of group.docs) {
      if (doc.date > today) skipped.push({ slug: group.slug, lang: doc.lang, date: doc.date });
      else byLang[doc.lang] = doc;
    }
    if (Object.keys(byLang).length) {
      articles.push({ slug: group.slug, imagesDir: existsSync(group.imagesDir) ? group.imagesDir : null, byLang });
    }
  }
  articles.sort((a, b) => a.slug.localeCompare(b.slug));
  skipped.sort((a, b) => a.date.localeCompare(b.date) || a.slug.localeCompare(b.slug) || a.lang.localeCompare(b.lang));
  return { articles, skipped, today };
}
