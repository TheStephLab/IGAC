import { escapeHtml } from '../lib/html.js';
import { wrapText } from '../lib/seo.js';

const FONT = 'Segoe UI, DejaVu Sans, Liberation Sans, Helvetica, Arial, sans-serif';
const ACCENT = '#0d6b5c';

/** "Butternut Box" → "BB", "Monzo" → "M". */
export const initials = (name) =>
  name
    .split(/\s+/)
    .filter((w) => /^[\p{L}\p{N}]/u.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

/** The site mark: two overlapping rings — "you" and "me" both get something. */
const markShapes = (fg = '#ffffff') =>
  `<circle cx="25" cy="32" r="12.5" fill="none" stroke="${fg}" stroke-width="5"/>` +
  `<circle cx="39" cy="32" r="12.5" fill="none" stroke="${fg}" stroke-width="5" stroke-opacity="0.75"/>`;

export const markSvg = ({ title = '', fullBleed = false, scale = 0.6, bg = ACCENT } = {}) => {
  const label = title ? `<title>${escapeHtml(title)}</title>` : '';
  const aria = title ? 'role="img"' : 'aria-hidden="true" focusable="false"';
  const offset = (64 * (1 - scale)) / 2;
  const frame = fullBleed
    ? `<rect width="64" height="64" fill="${bg}"/><g transform="translate(${offset} ${offset}) scale(${scale})">${markShapes()}</g>`
    : `<rect width="64" height="64" rx="16" fill="${bg}"/>${markShapes()}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" ${aria}>${label}${frame}</svg>`;
};

const textLines = (lines, { x, y, size, lineHeight, fill, weight = 400 }) =>
  lines
    .map(
      (line, i) =>
        `<text x="${x}" y="${y + i * lineHeight}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}">${escapeHtml(line)}</text>`,
    )
    .join('');

/** 1200×630 Open Graph card rendered to PNG at build time. `logo` is a data: URI shown in place of the badge initials. */
export const ogImageSvg = ({ kicker, title, subtitle, brand, onBrand, badge, logo, siteName }) => {
  const titleLines = wrapText(title, 28, 2);
  const subtitleLines = wrapText(subtitle, 52, 2);
  const titleY = 330;
  const subtitleY = titleY + (titleLines.length - 1) * 74 + 70;
  const badgeSvg = logo
    ? `<clipPath id="badge"><rect x="80" y="80" width="128" height="128" rx="32"/></clipPath>` +
      `<image x="80" y="80" width="128" height="128" href="${logo}" clip-path="url(#badge)" preserveAspectRatio="xMidYMid slice"/>`
    : badge
    ? `<rect x="80" y="80" width="128" height="128" rx="32" fill="${brand}"/>` +
      `<text x="144" y="166" text-anchor="middle" font-family="${FONT}" font-size="60" font-weight="800" fill="${onBrand}">${escapeHtml(badge)}</text>`
    : `<g transform="translate(80 80) scale(2)">${markSvg({ bg: brand }).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs><radialGradient id="glow" cx="1" cy="0" r="1"><stop offset="0" stop-color="${brand}" stop-opacity="0.45"/><stop offset="0.7" stop-color="${brand}" stop-opacity="0"/></radialGradient></defs>
<rect width="1200" height="630" fill="#121116"/>
<rect width="1200" height="630" fill="url(#glow)"/>
${badgeSvg}
${textLines([kicker.toUpperCase()], { x: 240, y: 154, size: 28, lineHeight: 0, fill: '#aaa6b4', weight: 700 })}
${textLines(titleLines, { x: 80, y: titleY, size: 66, lineHeight: 74, fill: '#ffffff', weight: 800 })}
${textLines(subtitleLines, { x: 80, y: subtitleY, size: 34, lineHeight: 46, fill: '#d9d6df' })}
<g transform="translate(80 528) scale(0.75)">${markShapes('#5fd4bd')}</g>
${textLines([siteName], { x: 136, y: 562, size: 28, lineHeight: 0, fill: '#5fd4bd', weight: 700 })}
</svg>`;
};
