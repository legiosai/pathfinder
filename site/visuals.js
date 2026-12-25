// Visual building blocks: generated certification badges and small SVG charts.
// Logos are inlined in index.html as #b-* symbols, from Simple Icons (CC0; the release of each is noted
// there), except Microsoft's four squares, drawn as plain geometry. Each symbol's viewBox is cropped to its mark.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

// The mark each issuer gets on a generated badge: its `logo` symbol in one colour, or `mono` text when there is
// no clean one. `scale` evens out the weight of solid or compact marks; `small` names a simpler cut for badges
// under 64 px, `smallWidth` the width it may take there (Cisco's bars alone, as its wordmark would not read).
export const PROVIDERS = {
  Anthropic: { logo: 'anthropic' },
  AWS: { logo: 'amazonwebservices' },
  NVIDIA: { logo: 'nvidia', scale: 0.92 },
  Databricks: { logo: 'databricks' },
  GitHub: { logo: 'github' },
  'Google Cloud': { logo: 'googlecloud' },
  Google: { logo: 'google', scale: 0.86 },
  HashiCorp: { logo: 'terraform' },
  'Linux Foundation': { logo: 'linuxfoundation' },
  'Red Hat': { logo: 'redhat' },
  LangChain: { logo: 'langchain' },
  Microsoft: { logo: 'microsoft', scale: 0.76 },
  Apple: { logo: 'apple', scale: 0.92 },
  Oracle: { logo: 'oracle', scale: 0.86 },
  OffSec: { mono: 'OS' },
  GIAC: { mono: 'GIAC' },
  IAPP: { mono: 'IAPP' },
  'Cloud Security Alliance': { mono: 'CSA' },
  Securiti: { mono: 'S' },
  'TCM Security': { mono: 'TCM' },
  Cisco: { logo: 'cisco', small: 'cisco-bridge', smallWidth: 70 },
  MikroTik: { logo: 'mikrotik' },
  Snowflake: { mono: 'SNOW' },
  CompTIA: { mono: 'CT' },
  ISC2: { mono: 'ISC2' },
  ISACA: { mono: 'ISACA' },
  'EC-Council': { mono: 'EC' },
  INE: { mono: 'INE' },
  'Hack The Box': { mono: 'HTB' },
  PeopleCert: { mono: 'PC' },
  HDI: { mono: 'HDI' },
};

// An issuer without an entry still gets a deliberate mark: its initials.
function initials(name) {
  const words = name.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map((w) => w[0]).join('').toUpperCase();
}
const providerOf = (name) => PROVIDERS[name] || { mono: initials(String(name || '')) };

const r2 = (n) => Math.round(n * 100) / 100;

/** The issuer's mark in the middle of the hexagon, higher when the code goes under it. A logo is fitted into one
 *  box with its proportions kept; letters fill a square. */
function markContent(p, big) {
  if (p.logo) {
    const id = big ? p.logo : p.small || p.logo;
    const s = p.scale || 1;
    const [w, h, cy] = big ? [50, 30, 45] : [p.smallWidth || 58, 40, 56];
    return `<use class="badge-mark" href="#b-${id}" x="${r2(50 - (w * s) / 2)}" y="${r2(cy - (h * s) / 2)}" width="${r2(w * s)}" height="${r2(h * s)}"/>`;
  }
  const { x, y, size } = big ? { x: 31, y: 24, size: 38 } : { x: 25, y: 31, size: 50 };
  const fs = size * (p.mono.length <= 1 ? 0.8 : p.mono.length <= 2 ? 0.62 : p.mono.length === 3 ? 0.5 : p.mono.length === 4 ? 0.4 : 0.33);
  return `<text class="badge-mark" x="${x + size / 2}" y="${y + size / 2}" dy="0.35em" text-anchor="middle" font-family="Geist, system-ui, sans-serif" font-weight="600" font-size="${fs.toFixed(1)}">${esc(p.mono)}</text>`;
}

/** The issuer's official badge when the catalog has one, otherwise a generated one in the site's greys: a hexagon in
 *  the strong line around the issuer's logo (or letters) in the ink. From 64 px up the exam code sits under the mark
 *  in grey; below that it would be a few pixels tall, so a small badge shows the mark alone, larger (rows print the
 *  code beside it). Official images load lazily; pass `eager` for the few that are visible as the page opens. */
export function badge(cert, size = 64, { label = true, eager = false } = {}) {
  if (cert.badge && cert.badge.src) {
    const alt = label ? `${esc(cert.provider)} ${esc(cert.code)} badge` : '';
    return `<img class="badge official" src="${esc(cert.badge.src)}" width="${size}" height="${Math.round((size * 112) / 100)}" alt="${alt}"${eager ? '' : ' loading="lazy"'} decoding="async" draggable="false">`;
  }
  const p = providerOf(cert.provider);
  const big = size >= 64;
  const code = cert.code.length > 14 ? `${cert.code.slice(0, 13)}…` : cert.code;
  const fit = code.length > 12 ? ' textLength="70" lengthAdjust="spacingAndGlyphs"' : '';
  return `<svg class="badge" width="${size}" height="${(size * 112) / 100}" viewBox="0 0 100 112" ${label ? `role="img" aria-label="${esc(cert.provider)} ${esc(cert.code)} badge"` : 'aria-hidden="true"'}>
    <path class="badge-line" d="M50 4 93 29v54L50 108 7 83V29z" vector-effect="non-scaling-stroke" stroke-width="${Math.max(1.25, size / 90).toFixed(2)}"/>
    ${markContent(p, big)}
    ${big ? `<text class="badge-code" x="50" y="80" text-anchor="middle" font-size="9.5"${fit}>${esc(code)}</text>` : ''}
  </svg>`;
}

// Exam domains in one grey scale, in the issuer's order: the first in the ink, each next one a step
// closer to the page. The steps spread over the n domains a certification has and are even in
// lightness (mixed in Lab), so neighbours stay apart in both themes; the last, at 45% ink, still
// stands at least 3.7:1 off the page. Names and weights stay in the legend as text.
export function domainColor(i, n) {
  const ink = n > 1 ? Math.round((100 - (55 * i) / (n - 1)) * 10) / 10 : 100;
  return `color-mix(in lab, var(--ink) ${ink}%, var(--bg))`;
}

/** Donut of domain weights with a centre label, in the domainColor grey scale. */
export function donut(domains, size = 168, { label = 'domains', aria = 'Exam domain weights' } = {}) {
  const r = 62;
  const c = 2 * Math.PI * r;
  const total = domains.reduce((s, d) => s + d.weight, 0) || 1;
  const gap = domains.length > 1 ? 3 : 0;
  let offset = 0;
  const segs = domains
    .map((d, i) => {
      const len = (d.weight / total) * c;
      const seg = `<circle class="seg" data-i="${i}" cx="80" cy="80" r="${r}" style="stroke:${domainColor(i, domains.length)}" stroke-dasharray="${Math.max(0, len - gap)} ${c}" stroke-dashoffset="${-offset}"><title>${esc(d.name)}: ${d.weight}%</title></circle>`;
      offset += len;
      return seg;
    })
    .join('');
  return `<svg class="donut" width="${size}" height="${size}" viewBox="0 0 160 160" role="img" aria-label="${esc(aria)}">
    <g transform="rotate(-90 80 80)">${segs}</g>
    <text x="80" y="76" text-anchor="middle" class="donut-n">${domains.length}</text>
    <text x="80" y="98" text-anchor="middle" class="donut-l">${esc(label)}</text>
  </svg>`;
}
