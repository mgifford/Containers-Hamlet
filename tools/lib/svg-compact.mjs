/*
 * Writes the same SVG outlines in fewer characters.
 *
 * Only paths made of straight absolute lines (M, L, H, V, Z) are touched.
 * Each point is stored as its distance from the one before, which is shorter
 * for small shapes. Distances are worked out from the already rounded
 * numbers, so every corner stays exactly where it was. Dimension lines keep
 * their absolute numbers because the checks measure them.
 */
const NUM = /-?(?:\d+\.?\d*|\.\d+)/g;

function shorten(d) {
  if (!/^M[-\d. ,MLHVZ]+$/.test(d)) return d;
  const places = Math.max(0, ...(d.match(/\.\d+/g) || []).map((s) => s.length - 1));
  if (places > 4) return d;
  const S = 10 ** places;
  const show = (v) => { const s = String(Number((v / S).toFixed(places))); return s.replace(/^(-?)0\./, '$1.'); };
  let x = 0, y = 0, sx = 0, sy = 0, out = '', last = '', tail = '';
  const push = (cmd, vals) => {
    let s = cmd !== last ? cmd : '';
    vals.map(show).forEach((v, i) => {
      const first = i === 0 && s === cmd;
      const joins = first || v[0] === '-' || (v[0] === '.' && tail.includes('.'));
      s += (joins ? '' : ' ') + v; tail = v;
    });
    out += s; last = cmd;
  };
  for (const [, cmd, rest] of d.matchAll(/([MLHVZ])([^MLHVZ]*)/g)) {
    const n = (rest.match(NUM) || []).map((v) => Math.round(Number(v) * S));
    if (cmd === 'Z') { out += 'z'; last = 'z'; x = sx; y = sy; continue; }
    if (cmd === 'M') {
      if (n.length < 2 || n.length % 2) return d;
      if (out) push('m', [n[0] - x, n[1] - y]); else push('M', [n[0], n[1]]);
      last = 'M'; [x, y] = n; sx = x; sy = y;
      n.splice(0, 2);
    }
    if (cmd === 'M' || cmd === 'L') {
      if (n.length % 2) return d;
      for (let i = 0; i < n.length; i += 2) {
        const dx = n[i] - x, dy = n[i + 1] - y;
        if (!dy && dx) push('h', [dx]); else if (!dx && dy) push('v', [dy]); else push('l', [dx, dy]);
        x = n[i]; y = n[i + 1];
      }
    } else for (const v of n) { if (cmd === 'H') { push('h', [v - x]); x = v; } else { push('v', [v - y]); y = v; } }
  }
  return out.length < d.length ? out : d;
}

/* A drawing in a file of its own can have short ids, and need not repeat a line width of 1, which is the default. */
function lean(svg) {
  if (!svg.startsWith('<svg')) return svg;
  const id = svg.match(/<title id="([^"]*-)t"/);
  if (id) svg = svg.replaceAll(`"${id[1]}`, '"').replaceAll(` ${id[1]}`, ' ').replaceAll(`url(#${id[1]}`, 'url(#');
  return /<(g|svg)\b[^>]*stroke-width/.test(svg) ? svg : svg.replaceAll(' stroke-width="1"', '');
}

export function compactSvg(svg) {
  svg = lean(svg);
  return svg.replace(/(<g class="dim"[^>]*>)?<path\b[^>]*>/g, (tag, dim) => (dim ? tag : tag.replace(/(\sd=")([^"]*)(")/, (_, a, d, b) => a + shorten(d) + b)));
}
