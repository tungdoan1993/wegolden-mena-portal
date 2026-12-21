import { escapeAttr, escapeHtml } from './html.js';

function imagePattern() {
  return /!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
}

function isSeparator(line) {
  const cells = splitRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function splitRow(line) {
  let text = line.trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|')) text = text.slice(0, -1);
  return text.split('|').map((cell) => cell.trim());
}

function isTableStart(lines, index) {
  return lines[index].includes('|') && lines[index + 1] && isSeparator(lines[index + 1]);
}

function isBlockStart(lines, index) {
  const line = lines[index];
  if (/^```/.test(line) || /^#{1,6}[ \t]/.test(line) || /^>\s?/.test(line)) return true;
  if (/^(\s*)(?:[-*]|\d+\.)\s+/.test(line)) return true;
  if (/^\s*([-*_])\1{2,}\s*$/.test(line)) return true;
  return isTableStart(lines, index);
}

function safeHref(href) {
  const value = href.trim();
  if (!value || /[\s<>"]/.test(value)) return null;
  if (/^(javascript|data|vbscript):/i.test(value)) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) && !/^(https?|mailto):/i.test(value)) return null;
  return value;
}

function renderInline(raw, images) {
  const tokens = [];
  const hold = (html) => {
    tokens.push(html);
    return `\u0000${tokens.length - 1}\u0000`;
  };
  let text = raw;
  text = text.replace(/`([^`]+)`/g, (_, code) => hold(`<code>${escapeHtml(code)}</code>`));
  text = text.replace(imagePattern(), (_, alt, src) => {
    const img = images.get(src);
    if (!img) return hold(escapeHtml(alt));
    const dims = img.width && img.height ? ` width="${img.width}" height="${img.height}"` : '';
    return hold(`<img src="${escapeAttr(img.src)}" alt="${escapeAttr(alt)}"${dims} loading="lazy" decoding="async">`);
  });
  text = text.replace(/\[([^\]]+)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g, (_, label, href) => {
    const inner = renderInline(label, images);
    const safe = safeHref(href);
    if (!safe) return hold(inner);
    const external = /^https?:/i.test(safe);
    const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return hold(`<a href="${escapeAttr(safe)}"${attrs}>${inner}</a>`);
  });
  text = text.replace(/\*\*([^*]+)\*\*/g, (_, inner) => hold(`<strong>${renderInline(inner, images)}</strong>`));
  text = text.replace(/__([^_]+)__/g, (_, inner) => hold(`<strong>${renderInline(inner, images)}</strong>`));
  text = text.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, (_, pre, inner) => `${pre}${hold(`<em>${renderInline(inner, images)}</em>`)}`);
  text = text.replace(/(^|[^_\w])_([^_\n]+)_(?!_)/g, (_, pre, inner) => `${pre}${hold(`<em>${renderInline(inner, images)}</em>`)}`);
  return escapeHtml(text).replace(/\u0000(\d+)\u0000/g, (_, index) => tokens[Number(index)]);
}

function renderList(items) {
  if (!items.length) return '';
  const base = Math.min(...items.map((item) => item.indent));
  const ordered = items.find((item) => item.indent === base)?.ordered ?? false;
  let html = ordered ? '<ol>' : '<ul>';
  let index = 0;
  while (index < items.length) {
    const item = items[index];
    if (item.indent !== base) {
      index++;
      continue;
    }
    index++;
    const children = [];
    while (index < items.length && items[index].indent > base) {
      children.push(items[index]);
      index++;
    }
    html += `<li>${renderInline(item.text, item.images)}${children.length ? renderList(children) : ''}</li>`;
  }
  html += ordered ? '</ol>' : '</ul>';
  return html;
}

function textsOf(block) {
  if (block.type === 'code') return [];
  if (block.type === 'list') return block.items.map((item) => item.text);
  if (block.type === 'table') return block.rows.flatMap((row) => splitRow(row));
  if (block.type === 'p') return block.lines;
  if (block.type === 'heading' || block.type === 'quote') return [block.text];
  return [];
}

export function parseBlocks(markdown) {
  const lines = String(markdown).replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === '') {
      i++;
      continue;
    }
    if (/^```/.test(line)) {
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: 'code', text: buf.join('\n') });
      continue;
    }
    const heading = /^(#{1,6})[ \t]+(.+?)\s*#*\s*$/.exec(line);
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2].trim() });
      i++;
      continue;
    }
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }
    if (isTableStart(lines, i)) {
      const rows = [];
      while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
        rows.push(lines[i]);
        i++;
      }
      blocks.push({ type: 'table', rows });
      continue;
    }
    if (/^(\s*)(?:[-*]|\d+\.)\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^(\s*)(?:[-*]|\d+\.)\s+/.test(lines[i])) {
        const match = /^(\s*)(?:[-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
        items.push({ indent: match[1].length, ordered: /^\s*\d+\./.test(lines[i]), text: match[2] });
        i++;
      }
      blocks.push({ type: 'list', items });
      continue;
    }
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'quote', text: buf.join(' ') });
      continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim() !== '' && !isBlockStart(lines, i)) {
      buf.push(lines[i]);
      i++;
    }
    blocks.push({ type: 'p', lines: buf });
  }
  return blocks;
}

/** Image src values used in the body, ignoring fenced code. */
export function markdownImageSrcs(markdown) {
  const srcs = [];
  for (const block of parseBlocks(markdown)) {
    for (const text of textsOf(block)) {
      for (const match of text.matchAll(imagePattern())) srcs.push(match[2]);
    }
  }
  return srcs;
}

function renderParagraph(lines, images) {
  const parts = [];
  lines.forEach((line, index) => {
    const hard = /[ \t]{2}$/.test(line);
    parts.push(renderInline(line.replace(/\s+$/, ''), images));
    if (index < lines.length - 1) parts.push(hard ? '<br>' : ' ');
  });
  return `<p>${parts.join('')}</p>`;
}

function plainLabel(text) {
  return text
    .replace(/!\[[^\]]*]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)]\([^)]*\)/g, '$1')
    .replace(/[*_`]/g, '')
    .trim();
}

function renderTable(rows, images, label) {
  const header = splitRow(rows[0]);
  const body = rows.slice(2).map((row) => splitRow(row));
  const head = header.map((cell) => `<th scope="col">${renderInline(cell, images)}</th>`).join('');
  const rowsHtml = body
    .map((row) => `<tr>${row.map((cell) => `<td>${renderInline(cell, images)}</td>`).join('')}</tr>`)
    .join('');
  const name = label || header.map(plainLabel).filter(Boolean).join(', ');
  const region = name ? ` tabindex="0" role="region" aria-label="${escapeAttr(name)}"` : ' tabindex="0"';
  return `<div class="table-wrap"${region}><table class="data-table"><thead><tr>${head}</tr></thead><tbody>${rowsHtml}</tbody></table></div>`;
}

/** Render article Markdown. `images` maps a src as written in the file to { src, width, height }. */
export function renderMarkdown(markdown, images = new Map()) {
  const html = [];
  let heading = '';
  for (const block of parseBlocks(markdown)) {
    if (block.type === 'heading') {
      // The page hero already has the single h1. Markdown ## stays h2, ### stays h3.
      // A leading # is clamped to h2 so the article never introduces a second h1.
      const level = Math.min(Math.max(block.level, 2), 6);
      heading = plainLabel(block.text);
      html.push(`<h${level}>${renderInline(block.text, images)}</h${level}>`);
    } else if (block.type === 'p') html.push(renderParagraph(block.lines, images));
    else if (block.type === 'list') {
      const items = block.items.map((item) => ({ ...item, images }));
      html.push(renderList(items));
    } else if (block.type === 'table') html.push(renderTable(block.rows, images, heading));
    else if (block.type === 'quote') html.push(`<blockquote><p>${renderInline(block.text, images)}</p></blockquote>`);
    else if (block.type === 'code') html.push(`<pre class="article-code"><code>${escapeHtml(block.text)}</code></pre>`);
    else if (block.type === 'hr') html.push('<hr>');
  }
  return html.join('\n');
}
