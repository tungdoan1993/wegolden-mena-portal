import { escapeAttr, escapeHtml } from '../seo.js';

/** One row per market. Times stay LTR so Arabic and Farsi do not reorder the digits. */
export function ghTable(rows) {
  const body = (rows || [])
    .map(
      (row) =>
        `<tr data-zone="${escapeAttr(row.zone)}"><th scope="row">${escapeHtml(row.place)}</th><td><bdi dir="ltr">${escapeHtml(row.time)}</bdi></td></tr>`,
    )
    .join('');
  return `<table class="ib-gh-table" data-gh-table><tbody>${body}</tbody></table>`;
}
