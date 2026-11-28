/** Escape text for HTML element content. */
export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Escape a value placed in a double-quoted HTML attribute. */
export function escapeAttr(value) {
  return escapeHtml(value).replace(/"/g, '&quot;');
}
