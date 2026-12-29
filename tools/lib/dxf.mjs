/*
 * Floor plans as DXF (release 12, the version most programs can read).
 * Millimetres, one file per floor, cut 1.2 m above the floor. Both floors of
 * a home share one origin, so they line up when one is loaded over the other.
 *
 * Code licence: AGPL-3.0-or-later. Generated drawings: CC BY-SA 4.0.
 */
import { CUT, toWorld } from './home-cad.mjs';

/* name: [colour index, line type, what is on it] */
export const LAYERS = {
  'A-WALL': [7, 'CONTINUOUS', 'finished walls'],
  'A-WALL-STEL': [8, 'DASHED', 'steel face of the container'],
  'A-WALL-PRTN': [7, 'CONTINUOUS', 'inside walls'],
  'A-DOOR': [30, 'CONTINUOUS', 'doors and their swing'],
  'A-GLAZ': [140, 'CONTINUOUS', 'windows and glass walls'],
  'A-GLAZ-HIGH': [140, 'DASHED', 'windows above the cut'],
  'A-STRS': [32, 'CONTINUOUS', 'stairs'],
  'A-FLOR-RAIL': [8, 'CONTINUOUS', 'guards'],
  'A-DECK': [34, 'CONTINUOUS', 'decks, porches and terraces'],
  'A-COLS': [8, 'CONTINUOUS', 'posts'],
  'A-FNDN': [8, 'DASHED', 'piles below'],
  'A-FURN': [8, 'CONTINUOUS', 'furniture and fittings'],
  'A-POWR': [5, 'CONTINUOUS', 'battery, heat pump, electrical panel and electric heaters'],
  'A-SOLR': [150, 'CONTINUOUS', 'ground solar panels'],
  'A-ROOF': [8, 'DASHED', 'roof edges above'],
  'A-AREA': [94, 'CONTINUOUS', 'room names and areas'],
  'A-DIMS': [1, 'CONTINUOUS', 'dimensions'],
  'A-NOTE': [7, 'CONTINUOUS', 'notes']
};
const ascii = (s) => String(s).replace(/[²]/g, '2').replace(/[×]/g, 'x').replace(/[–—−]/g, '-').replace(/[^\x20-\x7e]/g, '?');

export function toDXF({ design, elements }, storey, meta) {
  const out = [], g = (...a) => { for (let i = 0; i < a.length; i += 2) out.push(a[i], a[i + 1]); };
  const v = (x) => { const r = Math.round(x * 1000 * 10) / 10; return Object.is(r, -0) ? 0 : r; };
  const all = [];
  const track = (p) => { all.push(p); return p; };
  const ents = [];
  const e = (...a) => ents.push(a);
  const line = (layer, a, b) => { track(a); track(b); e(0, 'LINE', 8, layer, 10, v(a[0]), 20, v(a[1]), 11, v(b[0]), 21, v(b[1])); };
  const poly = (layer, q, closed = true) => { q.forEach(track); e(0, 'POLYLINE', 8, layer, 66, 1, 10, 0, 20, 0, 70, closed ? 1 : 0); q.forEach((p) => e(0, 'VERTEX', 8, layer, 10, v(p[0]), 20, v(p[1]))); e(0, 'SEQEND', 8, layer); };
  const upright = (deg) => { let a = ((deg % 360) + 360) % 360; if (a > 90.5 && a <= 270.5) a -= 180; return Math.round(((a + 360) % 360) * 100) / 100; };
  const label = (layer, p, s, h = 0.14, deg = 0, left = false) => { track(p); e(0, 'TEXT', 8, layer, 10, v(p[0]), 20, v(p[1]), 40, v(h), 1, ascii(s), ...(deg ? [50, upright(deg)] : []), ...(left ? [] : [72, 1, 73, 2, 11, v(p[0]), 21, v(p[1])])); };
  const DEG = 180 / Math.PI, box = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

  const wall = (w, inside) => {
    const W = (x, y) => toWorld(w.frame, [x, y, 0]), t = w.thickness, layer = inside ? 'A-WALL-PRTN' : 'A-WALL';
    let at = 0;
    const piece = (a, b) => { if (b - a > 0.01) poly(layer, box(a, b, 0, t).map((p) => W(...p))); };
    w.openings.slice().sort((a, b) => a.x - b.x).forEach((o) => {
      const a = o.x - o.width / 2, b = o.x + o.width / 2;
      piece(at, a); at = b;
      const type = o.fill ? o.fill.type : 'opening', mid = t > 0.2 ? 0.22 : t / 2;
      if (type === 'window') {
        const l = o.sill >= CUT ? 'A-GLAZ-HIGH' : 'A-GLAZ';
        line(l, W(a, 0), W(b, 0)); line(l, W(a, t), W(b, t)); line(l, W(a, mid - 0.02), W(b, mid - 0.02)); line(l, W(a, mid + 0.02), W(b, mid + 0.02));
      } else if (type === 'sliding-door') {
        line('A-GLAZ', W(a, mid - 0.03), W(o.x + 0.05, mid - 0.03)); line('A-GLAZ', W(o.x - 0.05, mid + 0.03), W(b, mid + 0.03));
        line('A-DOOR', W(a, 0), W(b, 0)); line('A-DOOR', W(a, t), W(b, t));
      } else if (type !== 'opening') {
        const c = W(a, 0), r = b - a, base = w.frame.a * DEG;
        line('A-DOOR', c, W(a, -r));
        track(W(b, -r));
        e(0, 'ARC', 8, 'A-DOOR', 10, v(c[0]), 20, v(c[1]), 40, v(r), 50, Math.round((((base - 90) % 360 + 360) % 360) * 100) / 100, 51, Math.round(((base % 360 + 360) % 360) * 100) / 100);
        if (t > 0.2) line('A-DOOR', W(a, t), W(b, t));
      }
    });
    piece(at, w.length);
    if (!inside) line('A-WALL-STEL', W(0, 0.07), W(w.length, 0.07));
  };
  const dimension = (a, b, off) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]], q = (p, k) => [p[0] + n[0] * k, p[1] + n[1] * k];
    line('A-DIMS', q(a, 0.1), q(a, off + 0.1)); line('A-DIMS', q(b, 0.1), q(b, off + 0.1)); line('A-DIMS', q(a, off), q(b, off));
    [a, b].forEach((p) => { const c = q(p, off); line('A-DIMS', [c[0] - (d[0] + n[0]) * 0.07, c[1] - (d[1] + n[1]) * 0.07], [c[0] + (d[0] + n[0]) * 0.07, c[1] + (d[1] + n[1]) * 0.07]); });
    label('A-DIMS', q([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], off + 0.14), Math.round(L * 1000), 0.14, Math.atan2(d[1], d[0]) * DEG);
  };

  /* On the upper plan the ground floor is left out, but its decks are not. */
  elements.filter((x) => x.storey === storey).forEach((x) => {
    x.plan.forEach((p) => {
      const W = (q) => toWorld(x.frame, [q[0], q[1], 0]);
      if (p.wall) { wall(x, p.inside); return; }
      if (p.room) {
        const c = W(p.at), size = Math.min(0.16, Math.max(0.07, Math.max(p.w, p.d) / (p.room.length * 0.95))), turn = x.frame.a * DEG + (p.d > p.w * 1.3 ? 90 : 0), a = upright(turn) / DEG, dn = [Math.sin(a) * size * 0.9, -Math.cos(a) * size * 0.9];
        label('A-AREA', [c[0] - dn[0], c[1] - dn[1]], p.room, size, turn); label('A-AREA', [c[0] + dn[0], c[1] + dn[1]], `${p.area.toFixed(1)} m2`, size * 0.8, turn); return;
      }
      const poly2 = p.world || (p.poly && p.poly.map(W));
      if (poly2) poly(p.layer, poly2);
      (p.lines || []).forEach(([a, b]) => line(p.layer, W(a), W(b)));
      if (p.line) line(p.layer, W(p.line[0]), W(p.line[1]));
      if (p.arrow) { const [a, b] = p.arrow; line(p.layer, W(a), W(b)); line(p.layer, W(b), W([b[0] - 0.15, b[1] + 0.08])); line(p.layer, W(b), W([b[0] - 0.15, b[1] - 0.08])); }
      if (p.text && p.layer !== 'A-FURN' && (p.layer !== 'A-POWR' || x.id.startsWith('sv-'))) { const c = [0, 1].map((k) => poly2.reduce((t, q) => t + q[k] / poly2.length, 0)); if (p.layer !== 'A-DECK') label(p.layer, c, p.text, 0.09); else label(p.layer, c, p.text, 0.12, x.frame.a * DEG); }
    });
  });
  design.modules.filter((m) => m.storey === storey).forEach((m) => {
    const north = elements.find((x) => x.id === `${m.id}-wall-north`), west = elements.find((x) => x.id === `${m.id}-wall-west`);
    dimension(toWorld(north.frame, [0, north.thickness, 0]), toWorld(north.frame, [north.length, north.thickness, 0]), 0.7);
    const e0 = north.thickness, f = west.frame; dimension(toWorld(f, [-e0, west.thickness, 0]), toWorld(f, [west.length + e0, west.thickness, 0]), 0.7);
  });
  const lo = [0, 1].map((k) => Math.min(...all.map((p) => p[k]))), hi = [0, 1].map((k) => Math.max(...all.map((p) => p[k])));
  [meta.title, `${meta.floor}. Cut 1.2 m above the floor. Millimetres. Project north is up.`, ...meta.notes].forEach((s, i) => label('A-NOTE', [lo[0], lo[1] - 0.6 - i * 0.32], s, i ? 0.16 : 0.24, 0, true));
  /* scale bar: 5 m */
  const by = lo[1] - 0.25; line('A-NOTE', [lo[0], by], [lo[0] + 5, by]); for (let i = 0; i <= 5; i++) line('A-NOTE', [lo[0] + i, by], [lo[0] + i, by + 0.1]); label('A-NOTE', [lo[0] + 5.4, by + 0.05], '5 m', 0.14);

  g(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$EXTMIN', 10, v(lo[0]), 20, v(lo[1] - 2.4), 9, '$EXTMAX', 10, v(hi[0]), 20, v(hi[1]), 9, '$LTSCALE', 40, 1, 0, 'ENDSEC');
  g(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LTYPE', 70, 2, 0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, 0, 0, 'LTYPE', 2, 'DASHED', 70, 0, 3, '__ __ __', 72, 65, 73, 2, 40, 180, 49, 120, 49, -60, 0, 'ENDTAB');
  g(0, 'TABLE', 2, 'LAYER', 70, Object.keys(LAYERS).length + 1, 0, 'LAYER', 2, '0', 70, 0, 62, 7, 6, 'CONTINUOUS');
  Object.entries(LAYERS).forEach(([k, l]) => g(0, 'LAYER', 2, k, 70, 0, 62, l[0], 6, l[1]));
  g(0, 'ENDTAB', 0, 'TABLE', 2, 'STYLE', 70, 1, 0, 'STYLE', 2, 'STANDARD', 70, 0, 40, 0, 41, 1, 50, 0, 71, 0, 42, 140, 3, 'txt', 4, '', 0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  ents.forEach((a) => g(...a));
  g(0, 'ENDSEC', 0, 'EOF');
  return out.join('\r\n') + '\r\n';
}
