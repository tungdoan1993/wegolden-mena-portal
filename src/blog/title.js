/** Visible document title for Markdown articles. The shared site title pattern is not used. */
export const TITLE_SUFFIX = ' | WeGolden';
export const TITLE_LIMIT = 60;

export function charLength(value) {
  return [...String(value)].length;
}

/**
 * "Title | WeGolden" when that fits in 60 characters; otherwise the article title alone.
 * The title itself is never truncated.
 */
export function articleDocumentTitle(title) {
  const text = String(title).trim();
  const withSuffix = `${text}${TITLE_SUFFIX}`;
  return charLength(withSuffix) <= TITLE_LIMIT ? withSuffix : text;
}
