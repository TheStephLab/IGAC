/** Conservative CSS minifier for hand-written stylesheets (no strings containing braces/comments). */
export const minifyCss = (css) =>
  css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,>])\s*/g, '$1')
    .replace(/:\s+/g, ':')
    .replace(/;}/g, '}')
    .trim();

/** Removes indentation and blank lines. Newlines are kept so inline whitespace semantics are unchanged. */
export const minifyHtml = (markup) =>
  markup
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
