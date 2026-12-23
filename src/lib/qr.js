import qrcode from 'qrcode-generator';
import { contrastRatio, hexToRgb } from './color.js';
import { escapeHtml } from './html.js';

const QUIET_ZONE = 4;
const FINDER = 7;
const LOGO_FRACTION = 0.22;
const MIN_INK_CONTRAST = 7;

/**
 * Encodes text as a QR matrix (`true` = dark) using error-correction level H,
 * which tolerates the centre logo covering a few percent of the modules.
 */
export const qrMatrix = (text, errorCorrection = 'H') => {
  if (!/^[\x20-\x7e]+$/.test(text)) throw new Error(`QR text must be printable ASCII: ${text}`);
  const qr = qrcode(0, errorCorrection);
  qr.addData(text, 'Byte');
  qr.make();
  const size = qr.getModuleCount();
  return Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => qr.isDark(r, c)));
};

const toHex = ({ r, g, b }) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** Darkens a brand colour towards black until it scans reliably on white (≥ 7:1 contrast). */
export const qrInk = (brandColor, background = '#ffffff') => {
  const base = hexToRgb(brandColor);
  for (let t = 0; t <= 1; t += 0.05) {
    const hex = toHex({ r: base.r * (1 - t), g: base.g * (1 - t), b: base.b * (1 - t) });
    if (contrastRatio(hex, background) >= MIN_INK_CONTRAST) return hex;
  }
  return '#000000';
};

const round = (n) => Number(n.toFixed(2));

const roundedRect = (x, y, w, h, r) =>
  `M${round(x + r)} ${y}h${round(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${round(h - 2 * r)}a${r} ${r} 0 0 1 -${r} ${r}` +
  `h-${round(w - 2 * r)}a${r} ${r} 0 0 1 -${r} -${r}v-${round(h - 2 * r)}a${r} ${r} 0 0 1 ${r} -${r}z`;

const inFinder = (r, c, n) =>
  (r < FINDER && c < FINDER) || (r < FINDER && c >= n - FINDER) || (r >= n - FINDER && c < FINDER);

/**
 * Renders a QR code as a compact, self-contained SVG string: rounded finder eyes,
 * brand-tinted ink and an optional centre logo (modules underneath are cleared).
 *
 * @param {object} options
 * @param {string} options.text      Payload to encode (printable ASCII, e.g. a URL).
 * @param {string} options.label     Accessible name for the image.
 * @param {string} options.id        Unique id prefix (one per document).
 * @param {string} [options.color]   Brand colour; darkened as needed for contrast.
 * @param {string} [options.logoHref] Same-origin URL or data URI for the centre logo.
 */
export const qrSvg = ({ text, label, id, color = '#111111', logoHref }) => {
  const matrix = qrMatrix(text);
  const n = matrix.length;
  const total = n + QUIET_ZONE * 2;
  const ink = qrInk(color);

  // Logo box is centred, odd-sized (n is always odd) and padded by one cleared module.
  let logoSize = Math.max(5, Math.round(n * LOGO_FRACTION));
  if (logoSize % 2 === 0) logoSize += 1;
  const logoStart = (n - logoSize) / 2;
  const clearStart = logoStart - 1;
  const clearEnd = logoStart + logoSize + 1;
  const isCleared = (r, c) => logoHref && r >= clearStart && r < clearEnd && c >= clearStart && c < clearEnd;

  // Merge horizontal runs of dark modules into one path to keep the markup small.
  let data = '';
  for (let r = 0; r < n; r += 1) {
    let c = 0;
    while (c < n) {
      if (!matrix[r][c] || inFinder(r, c, n) || isCleared(r, c)) {
        c += 1;
        continue;
      }
      const start = c;
      while (c < n && matrix[r][c] && !inFinder(r, c, n) && !isCleared(r, c)) c += 1;
      data += `M${start + QUIET_ZONE} ${r + QUIET_ZONE}h${c - start}v1h-${c - start}z`;
    }
  }

  const eyes = [
    [0, 0],
    [0, n - FINDER],
    [n - FINDER, 0],
  ]
    .map(([r, c]) => {
      const x = c + QUIET_ZONE;
      const y = r + QUIET_ZONE;
      return roundedRect(x, y, 7, 7, 2) + roundedRect(x + 1, y + 1, 5, 5, 1.25) + roundedRect(x + 2, y + 2, 3, 3, 0.9);
    })
    .join('');

  let logo = '';
  if (logoHref) {
    const x = logoStart + QUIET_ZONE;
    const radius = round(logoSize * 0.22);
    logo =
      `<clipPath id="${id}-clip"><rect x="${x}" y="${x}" width="${logoSize}" height="${logoSize}" rx="${radius}"/></clipPath>` +
      `<image href="${escapeHtml(logoHref)}" x="${x}" y="${x}" width="${logoSize}" height="${logoSize}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id}-clip)"/>` +
      `<rect x="${x}" y="${x}" width="${logoSize}" height="${logoSize}" rx="${radius}" fill="none" stroke="#000" stroke-opacity=".12" stroke-width=".15"/>`;
  }

  const px = Math.max(168, Math.min(240, total * 3));
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" role="img" aria-label="${escapeHtml(label)}">` +
    `<rect width="${total}" height="${total}" rx="${QUIET_ZONE / 2}" fill="#fff"/>` +
    `<path fill="${ink}" fill-rule="evenodd" d="${eyes}"/>` +
    `<path fill="${ink}" shape-rendering="crispEdges" d="${data}"/>` +
    logo +
    `</svg>`
  );
};
