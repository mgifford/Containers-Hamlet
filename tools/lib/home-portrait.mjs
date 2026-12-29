/*
 * Building pictures for the six cabins, drawn at build time from the same
 * design object as the Design Lab plans, elevations and sections.
 *
 * Each picture is a small static SVG: no script, no WebGL and no photographs.
 * Everything is a convex solid, and solids are ordered by finding a plane
 * between each overlapping pair, so stacked, crossed and angled containers
 * overlap correctly from any side.
 *
 * Code licence: AGPL-3.0-or-later. Drawings: CC BY-SA 4.0.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Model = require('../../site/js/design-model.js');
const Schema = require('../../site/js/design-schema.js');
const Energy = require('../../site/js/design-energy.js');

const RAD = Math.PI / 180;
const LIFT = 26, CUT_LIFT = 52; /* camera height above the horizon, degrees */
const CUT = 1.2;
const n = (v) => { const r = Math.round(v * 10) / 10; return Object.is(r, -0) ? 0 : r; };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const tone = (hex, f) => '#' + [1, 3, 5].map((i) => ('0' + Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f))).toString(16)).slice(-2)).join('');

const ROOM = { sleeping: '#d9d2ea', bathroom: '#c9e2ec', kitchen: '#f3dcae', living: '#d7e5c4', dining: '#efd9bf', work: '#e6e0b4', storage: '#dcd8cd', circulation: '#ece6d6', entry: '#ece6d6' };
const GLASS = '#a9d3dc';
const HALL = '#9a7448'; /* timber cladding of an enclosed hall */
const DECK = '#c79f6b';

/* A prism with a flat outline and a top and bottom that may slope. */
function solid(outline, z0, z1, style) {
  const zs = (z, i) => (Array.isArray(z) ? z[i] : z);
  const low = outline.map((p, i) => [p[0], p[1], zs(z0, i)]), high = outline.map((p, i) => [p[0], p[1], zs(z1, i)]);
  const pts = low.concat(high), mid = pts.reduce((t, p) => t.map((v, i) => v + p[i] / pts.length), [0, 0, 0]);
  const quads = [{ side: 'top', pts: high }, { side: 'bottom', pts: low.slice().reverse() }];
  outline.forEach((_, i) => { const j = (i + 1) % outline.length; quads.push({ side: i, pts: [low[i], low[j], high[j], high[i]] }); });
  const faces = quads.map((f) => {
    let nrm = unit(cross(sub(f.pts[1], f.pts[0]), sub(f.pts[2], f.pts[0])));
    if (!nrm.some((v) => Math.abs(v) > 0.001)) nrm = unit(cross(sub(f.pts[2], f.pts[0]), sub(f.pts[3], f.pts[0])));
    if (dot(nrm, sub(f.pts[0], mid)) < 0) nrm = nrm.map((v) => -v);
    return { ...f, normal: nrm, offset: dot(nrm, f.pts[0]) };
  });
  return { pts, faces, mid, ...style };
}

function camera(turn, lift) {
  const up = lift * RAD;
  const a = turn * RAD, right = [Math.cos(a), Math.sin(a)], near = [-Math.sin(a), Math.cos(a)];
  return {
    view: [near[0] * Math.cos(up), near[1] * Math.cos(up), Math.sin(up)],
    flat: (p) => [p[0] * right[0] + p[1] * right[1], (p[0] * near[0] + p[1] * near[1]) * Math.sin(up) - p[2] * Math.cos(up)],
    near: (p) => p[0] * near[0] + p[1] * near[1],
    right
  };
}

/* 1 when b must be painted after a, -1 when before, 0 when it does not matter. */
function inFront(a, b, view) {
  if (a.box[0] >= b.box[2] || b.box[0] >= a.box[2] || a.box[1] >= b.box[3] || b.box[1] >= a.box[3]) return 0;
  /* what stands on a floor is always painted after it, even where the solids touch */
  const stands = (x) => ['wall', 'pane', 'fixture', 'guard'].includes(x.kind);
  if (a.kind === 'ghost' && b.kind !== 'ghost') return 1;
  if (b.kind === 'ghost' && a.kind !== 'ghost') return -1;
  if (a.kind === 'floor' && stands(b)) return 1;
  if (b.kind === 'floor' && stands(a)) return -1;
  let best = -0.45, order = 0; const clear = new Set();
  const test = (from, to, sign) => from.faces.forEach((f) => {
    const facing = dot(f.normal, view);
    if (Math.abs(facing) < 0.02) return;
    const gap = Math.min(...to.pts.map((p) => dot(f.normal, p))) - f.offset;
    if (gap > -1e-4) clear.add(facing > 0 ? sign : -sign);
    if (gap > best + 1e-6) { best = gap; order = facing > 0 ? sign : -sign; }
  });
  test(a, b, 1); test(b, a, -1);
  return clear.size > 1 ? 0 : order; /* either order is right when one plane says before and another says after */
}
function paintOrder(solids, view) {
  const waits = solids.map(() => new Set());
  solids.forEach((a, i) => solids.forEach((b, j) => {
    if (j <= i) return;
    const o = inFront(a, b, view);
    if (o > 0) waits[j].add(i); else if (o < 0) waits[i].add(j);
  }));
  const left = new Set(solids.keys()), out = [], depth = solids.map((s) => dot(s.mid, view));
  while (left.size) {
    const free = [...left].filter((i) => ![...waits[i]].some((k) => left.has(k)));
    const pick = (free.length ? free : [...left]).sort((x, y) => depth[x] - depth[y] || x - y)[0];
    left.delete(pick); out.push(solids[pick]);
  }
  return out;
}

const local = (m, x, y) => { const c = Math.cos((m.rotation_deg || 0) * RAD), s = Math.sin((m.rotation_deg || 0) * RAD); return [m.position_m[0] + x * c - y * s, m.position_m[1] + x * s + y * c]; };
const rect = (m, x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => local(m, p[0], p[1]));
const FACE = ['north', 'east', 'south', 'west']; /* outline edge order used by rect() */

/* Position along an outline edge for an opening measured from the west or north end. */
function onFace(m, face, at) {
  const e = Energy.skinOf(m), L = m.nominal.length_m / 2, W = m.nominal.width_m / 2;
  return face === 'north' ? local(m, -L + at, -W - e) : face === 'south' ? local(m, -L + at, W + e) : face === 'east' ? local(m, L + e, -W + at) : local(m, -L - e, -W + at);
}

/* A partition that only holds the door in an open container end or a shared wall. The opening there is drawn instead. */
export function atOpening(m, p) {
  const end = p.from[0] === p.to[0] && Math.abs(p.from[0]) >= m.nominal.length_m / 2 - 0.3;
  return end || (!!m.shared_face && p.from[1] === p.to[1] && (m.shared_face === 'north' ? -1 : 1) * p.from[1] > m.nominal.width_m / 2 - 0.3);
}

function buildWhole(d, solids) {
  const rg = Model.roofGeometry(d);
  const roofs = rg.segments || [rg];
  const terraces = d.roof_form.terraces || [];
  const colour = d.roof_form.colour || '#2f5a49';
  d.modules.forEach((m) => {
    const e = Energy.skinOf(m), L = m.nominal.length_m / 2, W = m.nominal.width_m / 2, box = Model.moduleBox3D(m), z0 = box.minZ, z1 = m.insulation.lower_roof_mm ? Model.moduleTop(m) : box.maxZ;
    solids.push(solid(rect(m, -L - Energy.skinAt(m, 'west'), L + Energy.skinAt(m, 'east'), -W - Energy.skinAt(m, 'north'), W + Energy.skinAt(m, 'south')), z0, z1, { kind: 'module', module: m, bare: m.shared_face, fill: m.cladding.colour, piles: m.storey === 0, top: '#8b8d80' }));
    if (Energy.skinStrip(m)) { const r = Energy.skinStrip(m); solids.push(solid(rect(m, r.x0, r.x1, r.y0, r.y1), z0, z1, { kind: 'module', module: m, only: m.shared_face, fill: m.cladding.colour, top: '#8b8d80' })); }
  });
  Energy.soffits(d).forEach((s) => solids.push(solid([[s.x0, s.y0], [s.x1, s.y0], [s.x1, s.y1], [s.x0, s.y1]], s.z0, s.z1, { kind: 'band', fill: tone(s.module.cladding.colour, 0.62) })));
  /* The floor zone between a stacked pair, so the upper module visibly rests on something. */
  d.modules.filter((u) => u.storey > 0).forEach((u) => d.modules.filter((m) => m.storey === 0).forEach((m) => {
    const box = (q) => { const c = Energy.skinCorners(q); return [0, 1].flatMap((i) => [Math.min(...c.map((p) => p[i])), Math.max(...c.map((p) => p[i]))]); };
    const a = box(u), b = box(m), x0 = Math.max(a[0], b[0]) + 0.1, x1 = Math.min(a[1], b[1]) - 0.1, y0 = Math.max(a[2], b[2]) + 0.02, y1 = Math.min(a[3], b[3]) - 0.02;
    if (x1 > x0 && y1 > y0) solids.push(solid([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], Model.moduleTop(m), Model.moduleBase(u), { kind: 'band', fill: '#3b3a35' }));
  }));
  roofs.forEach((g) => {
    const turn = (p) => (g.rotation_deg ? Energy.turnAbout(p, g.pivot, g.rotation_deg) : p);
    const flat = g.type === 'flat' || g.type === 'canopy' || g.type === 'green';
    const quad = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(turn);
    const b = g.base_m, low = g.lift ? g.top_m - g.lift : b, tan = Math.tan(g.pitch_deg * RAD), mid = (g.minY + g.maxY) / 2;
    const slab = (x0, x1, y0, y1, f, extra) => { const o = quad(x0, x1, y0, y1), z = [f(y0), f(y0), f(y1), f(y1)]; solids.push(solid(o, z, z.map((v) => v + 0.16), { kind: 'roof', fill: colour, ...extra })); };
    if (g.terrace && terraces.includes(g.module)) {
      solids.push(solid(quad(g.minX, g.maxX, g.minY, g.maxY), low, g.lift ? g.top_m : b + 0.12, { kind: 'terrace', fill: '#a98a5f', top: DECK, rail: true, roofs: g }));
      return;
    }
    if (flat) {
      const canopy = g.type === 'canopy';
      if (canopy) solids.push(solid(quad(g.minX + 0.85, g.maxX - 0.85, g.minY + 0.85, g.maxY - 0.85), b, b + 0.22, { kind: 'infill', fill: '#5a4a3a' }));
      solids.push(solid(quad(g.minX, g.maxX, g.minY, g.maxY), canopy ? b + 0.22 : low, g.lift ? g.top_m : b + (canopy ? 0.4 : 0.28), { kind: 'roof', fill: canopy ? '#6d5a45' : '#5c4c3b', top: rg.green && !g.terrace ? '#8fae6d' : canopy ? colour : '#7d8276', sedum: rg.green && !g.terrace }));
      return;
    }
    const oh = g.overhang_m, f = g.type === 'gable' ? (y) => b + (g.depth / 2 - Math.abs(y - mid)) * tan : g.type === 'butterfly' ? (y) => b + Math.abs(y - mid) * tan : (y) => b + (g.maxY - y) * tan;
    const halves = g.type === 'gable' || g.type === 'butterfly' ? [[g.minY, mid], [mid, g.maxY]] : [[g.minY, g.maxY]];
    halves.forEach(([y0, y1]) => {
      const a = Math.max(y0, g.minY + oh), c = Math.min(y1, g.maxY - oh);
      const host = d.modules.filter((m) => m.id === g.module)[0] || d.modules[0];
      solids.push(solid(quad(g.minX + oh, g.maxX - oh, a, c), b, [f(a), f(a), f(c), f(c)], { kind: 'infill', fill: tone(host.cladding.colour, 0.9) }));
      slab(g.minX, g.maxX, y0, y1, f, {});
    });
  });
  d.connections.forEach((c) => {
    const o = Model.connectionCorners(c), base = d.foundation.clearance_m;
    if (c.glazed) {
      const under = !rg.segments; /* a continuous roof covers the link */
      solids.push(solid(o, base - 0.16, base, { kind: 'deck', fill: '#8a6a44', top: DECK }));
      const head = under && Energy.skinOf(d.modules[0]) ? 3.3 : null;
      solids.push(solid(o, base, head || (under ? rg.base_m : 3.3), { kind: 'glass', roofed: under }));
      if (head) solids.push(solid(o, head, rg.base_m, { kind: 'infill', fill: tone(d.modules[0].cladding.colour, 0.9) })); /* insulated header over the link */
    } else if (c.enclosed) {
      solids.push(solid(o, base - 0.2, rg.segments ? c.top_m : rg.base_m, { kind: 'pier', fill: HALL, top: '#6d5a45', hall: c, zFloor: base }));
    } else solids.push(solid(o, 0, c.top_m || 2.65, { kind: 'pier', fill: '#7c6248', top: '#6d5a45' }));
    (c.landings || []).forEach((l) => solids.push(solid(Model.landingCorners(c, l), base - 0.16, base - 0.02, { kind: 'deck', fill: '#8a6a44', top: DECK, posts: true })));
  });
  d.porches.forEach((p) => {
    const m = Model.moduleById(d, p.module), o = Model.porchCorners(m, p), base = Model.moduleBase(m);
    solids.push(solid(o, base - 0.18, base - 0.02, { kind: 'deck', fill: '#8a6a44', top: DECK, posts: true }));
    if (p.roof) {
      const inner = p.face === 'south' ? [2, 3] : p.face === 'north' ? [0, 1] : p.face === 'east' ? [1, 2] : [3, 0];
      const c = o.reduce((t, q) => [t[0] + q[0] / 4, t[1] + q[1] / 4], [0, 0]);
      inner.forEach((k) => { const q = mix(o[k], c, 0.05), s = 0.07; solids.push(solid([[q[0] - s, q[1] - s], [q[0] + s, q[1] - s], [q[0] + s, q[1] + s], [q[0] - s, q[1] + s]], base, base + 2.5, { kind: 'post', fill: '#7a5f41' })); });
      solids.push(solid(o, base + 2.5, base + 2.62, { kind: 'roof', fill: '#6d5a45', top: colour }));
    }
  });
  d.decks.forEach((dk) => { const p = Model.porchById(d, dk.porch), m = p && Model.moduleById(d, p.module); if (m) solids.push(solid(Model.deckCorners(m, p, dk), Model.moduleBase(m) - 0.18, Model.moduleBase(m) - 0.04, { kind: 'deck', fill: '#8a6a44', top: '#d3b384', posts: true })); });
  (d.roof_form.posts || []).forEach(([x, y]) => solids.push(solid([[x - 0.08, y - 0.08], [x + 0.08, y - 0.08], [x + 0.08, y + 0.08], [x - 0.08, y + 0.08]], 0, rg.base_m, { kind: 'post', fill: '#7a5f41' })));
  outsideStairs(d, solids);
  services(d, solids);
  const pv = Energy.panelGeometry(d);
  pv.arrays.forEach((a) => {
    const rows = {};
    a.panels.forEach((p) => { (rows[p.row] = rows[p.row] || []).push(p); });
    Object.values(rows).forEach((r) => {
      const first = r[0].corners, last = r[r.length - 1].corners, q = [first[0], last[1], last[2], first[3]];
      const outline = q.map((p) => [p[0], p[1]]), z = q.map((p) => p[2] + 0.12);
      solids.push(solid(outline, z.map((v) => v - 0.05), z, { kind: 'solar', fill: '#0f2f3d', top: '#1d4a60', cells: r.length, stand: a.surface_kind === 'ground' || a.surface_kind === 'canopy' ? z.map((v) => v - 0.05) : null }));
    });
  });
}

/* A thin sloping plate per flight with its treads and handrails, and a deck on legs per landing. */
function outsideStairs(d, solids, labels) {
  const parts = Model.externalStairParts(d);
  parts.forEach((s) => solids.push(solid(s.poly, s.z.map((v) => v - (s.kind === 'flight' ? 0.2 : 0.16)), s.z, { kind: 'stair', fill: '#8a6a44', top: DECK, posts: s.kind === 'landing', steps: s.steps, rise: s.kind === 'flight' })));
  const top = parts.find((s) => s.kind === 'flight');
  if (labels && top) labels.push({ at: [...mix(top.poly[0], top.poly[2], 0.5), (top.z[0] + top.z[1]) / 2], text: 'Outside stair' });
}

/* The battery cupboard stands on legs. The heat pump hangs on wall brackets, above the snow. */
function services(d, solids, labels) {
  const top = d.foundation.clearance_m + CUT;
  Model.serviceBoxes(d).forEach((s) => {
    const battery = s.type === 'battery-cupboard', z1 = labels ? Math.min(top, s.z1) : s.z1;
    solids.push(solid(s.corners, s.z0, z1, { kind: 'service', fill: battery ? '#2f6a86' : '#d5dad7', top: battery ? '#244f64' : '#b9c2be', posts: battery, fan: battery ? null : s.face, doors: battery && s.face }));
    if (labels) labels.push({ at: [(s.corners[0][0] + s.corners[2][0]) / 2, (s.corners[0][1] + s.corners[2][1]) / 2, z1], text: battery ? 'Battery' : 'Heat pump' });
  });
}

function buildCut(d, storey, solids, labels) {
  d.modules.filter((m) => m.storey < storey).forEach((m) => {
    const e = Energy.skinOf(m), L = m.nominal.length_m / 2 + e, W = m.nominal.width_m / 2 + e;
    solids.push(solid(rect(m, -L, L, -W, W), Model.moduleBox3D(m).minZ, Model.moduleTop(m), { kind: 'ghost', fill: '#c9c6b8', top: '#dcd9cc', piles: true }));
  });
  if (storey > 0) d.connections.filter((c) => !c.glazed).forEach((c) => solids.push(solid(Model.connectionCorners(c), c.enclosed ? d.foundation.clearance_m - 0.2 : 0, c.top_m || 2.65, { kind: 'ghost', fill: '#c9c6b8', top: '#dcd9cc' })));
  d.modules.filter((m) => m.storey === storey).forEach((m) => {
    const L = m.nominal.length_m / 2, W = m.nominal.width_m / 2, z = Model.moduleBase(m), t = 0.13, e = Energy.skinOf(m);
    solids.push(solid(rect(m, -L - Energy.skinAt(m, 'west'), L + Energy.skinAt(m, 'east'), -W - Energy.skinAt(m, 'north'), W + Energy.skinAt(m, 'south')), z - 0.2, z, { kind: 'floor', fill: tone(m.cladding.colour, 0.7), top: '#ece6d6', piles: storey === 0, rooms: homeRooms(d).filter((r) => r.module === m.id && !r.connection) }));
    const bare = Energy.skinStrip(m);
    if (bare) solids.push(solid(rect(m, bare.x0, bare.x1, bare.y0, bare.y1), z - 0.2, z, { kind: 'floor', fill: tone(m.cladding.colour, 0.7), top: '#ece6d6' }));
    const wall = (face, len, only) => {
      const e = only ? Energy.skinOf(m) : Energy.skinAt(m, face), e0 = Energy.skinAt(m, 'west'), e1 = Energy.skinAt(m, 'east');
      const cuts = m.openings.filter((o) => o.face === face).map((o) => ({ a: o.position_m - o.width_m / 2, b: o.position_m + o.width_m / 2, sill: o.sill_m, glass: o.type === 'window' })).sort((x, y) => x.a - y.a);
      const strip = (a, b, h, extra) => {
        if (b - a < 0.02) return;
        const o = face === 'north' ? rect(m, -L + a, -L + b, -W - e, -W + t) : face === 'south' ? rect(m, -L + a, -L + b, W - t, W + e) : face === 'east' ? rect(m, L - t, L + e, -W + a, -W + b) : rect(m, -L - e, -L + t, -W + a, -W + b);
        solids.push(solid(o, z + (extra ? extra.from : 0), z + h, { kind: 'wall', fill: m.cladding.colour, top: '#4a4238', ...extra }));
      };
      const side = face === 'east' || face === 'west';
      let at = only ? only[0] : side ? t : -e0; const end = only ? only[1] : side ? len - t : len + e1;
      cuts.filter((c) => c.b > at && c.a < end).forEach((c) => { strip(at, c.a, CUT); if (c.glass) strip(c.a, c.b, Math.min(CUT, c.sill)); if (c.glass && c.sill < CUT - 0.15) strip(c.a, c.b, CUT, { from: c.sill, kind: 'pane' }); at = c.b; });
      strip(at, end, CUT);
    };
    wall('north', m.nominal.length_m); wall('south', m.nominal.length_m); wall('east', m.nominal.width_m); wall('west', m.nominal.width_m);
    if (bare) wall(m.shared_face, m.nominal.length_m, [bare.x0 + L, bare.x1 + L]);
    if (d.interior && d.interior.status === 'authored') {
      d.interior.partitions.filter((p) => p.module === m.id && !atOpening(m, p)).forEach((p) => {
        const along = p.from[0] !== p.to[0] ? 0 : 1, fixed = p.from[1 - along];
        const door = d.interior.doors.find((x) => x.partition === p.id), y0 = p.from[along], y1 = p.to[along], at = door ? y0 + (y1 - y0) * door.position_m : null;
        const run = (a, b) => { if (b - a > 0.05) solids.push(solid(along ? rect(m, fixed - 0.05, fixed + 0.05, a, b) : rect(m, a, b, fixed - 0.05, fixed + 0.05), z, z + CUT, { kind: 'wall', fill: '#cfc6b2', top: '#4a4238' })); };
        if (door) { run(y0, at - door.width_m / 2); run(at + door.width_m / 2, y1); } else run(y0, y1);
      });
      const roomModule = Object.fromEntries(d.interior.rooms.map((r) => [r.id, r.module]));
      const TALL = { desk: 0.74, wardrobe: CUT, bed: 0.5, heater: 0.6, sofa: 0.45, table: 0.72, counter: 0.9, wc: 0.42, sink: 0.8, shower: 0.06 };
      d.interior.fixtures.filter((f) => roomModule[f.room] === m.id).forEach((f) => {
        const [x, y] = f.position_m, [w, h] = f.size_m;
        if (f.type === 'stair') { stairSteps(m, f, z, solids); return; }
        if (f.type === 'stair-void') { stairOpening(m, f, z, solids); return; }
        if (f.type === 'electric-heater' || f.type === 'electrical-panel') { const low = f.type === 'electric-heater' ? [0.15, 0.65] : [0.6, CUT]; solids.push(solid(rect(m, x - w / 2, x + w / 2, y - h / 2, y + h / 2), z + low[0], z + low[1], { kind: 'fixture', fill: f.type === 'electric-heater' ? '#f0b48a' : '#2f6a86' })); return; }
        if (f.type === 'heater') labels.push({ at: [...local(m, x, y), z + 0.6], text: 'Heater' });
        solids.push(solid(rect(m, x - w / 2, x + w / 2, y - h / 2, y + h / 2), z, z + (TALL[f.type] || 0.5), { kind: 'fixture', fill: f.type === 'heater' ? '#e2703a' : f.type === 'bed' || f.type === 'sofa' ? '#8d9fb0' : ['counter', 'table', 'desk', 'wardrobe'].includes(f.type) ? '#b98d5c' : '#f4f6f4' }));
      });
    }
    if (storey === 0 && d.levels.length > 1 && !d.interior.fixtures.some((f) => f.type === 'stair')) {
      const zone = m.zones.find((q) => /stair/i.test(q.name));
      if (zone) for (let i = 0; i < 6; i++) { const x = -L + Math.min(zone.end_m, 2 * L) - 0.3 - (i + 1) * 0.27; if (x > -L + zone.start_m) solids.push(solid(rect(m, x, x + 0.27, -W + t, -W + t + 0.9), z, z + 0.2 * (6 - i), { kind: 'fixture', fill: '#a98a5f' })); }
    }
    const stair = d.interior && d.interior.fixtures.find((f) => /^stair/.test(f.type) && d.interior.rooms.find((r) => r.id === f.room).module === m.id);
    if (stair) labels.push({ at: [...local(m, ...stair.position_m), z + (storey ? 0.05 : 0.9)], text: storey ? 'Stair down' : 'Stair up' });
    homeRooms(d).filter((r) => r.module === m.id && !/passage/i.test(r.name)).forEach((r) => labels.push({ at: [...local(m, r.mid[0], r.mid[1]), z + 0.05], text: r.short }));
  });
  if (storey === 0) {
    const base = d.foundation.clearance_m;
    services(d, solids, labels);
    d.connections.forEach((c) => {
      const o = Model.connectionCorners(c);
      if (c.enclosed) { hallCut(d, c, base, solids); (c.landings || []).forEach((l) => solids.push(solid(Model.landingCorners(c, l), base - 0.16, base - 0.02, { kind: 'deck', fill: '#8a6a44', top: DECK, posts: true }))); return; }
      if (c.glazed) { solids.push(solid(o, base - 0.2, base, { kind: 'deck', fill: '#8a6a44', top: '#dcecee' })); solids.push(solid(o, base, base + CUT, { kind: 'glass', open: true })); } else solids.push(solid(o, 0, base + CUT, { kind: 'pier', fill: '#7c6248', top: '#4a4238' }));
      labels.push({ at: [...c.position_m, base + (c.glazed ? 0.05 : CUT)], text: c.name || 'Link' });
      (c.landings || []).forEach((l) => solids.push(solid(Model.landingCorners(c, l), base - 0.16, base - 0.02, { kind: 'deck', fill: '#8a6a44', top: DECK, posts: true })));
    });
    d.porches.forEach((p) => { const m = Model.moduleById(d, p.module), o = Model.porchCorners(m, p); solids.push(solid(o, base - 0.18, base - 0.02, { kind: 'deck', fill: '#8a6a44', top: DECK, posts: true })); labels.push({ at: [(o[0][0] + o[2][0]) / 2, (o[0][1] + o[2][1]) / 2, base], text: 'Porch' }); });
  } else {
    outsideStairs(d, solids, labels);
    (Model.roofGeometry(d).segments || []).filter((g) => g.terrace && (d.roof_form.terraces || []).includes(g.module)).forEach((g) => {
      const o = [[g.minX, g.minY], [g.maxX, g.minY], [g.maxX, g.maxY], [g.minX, g.maxY]];
      solids.push(solid(o, g.lift ? g.top_m - g.lift : g.base_m, g.lift ? g.top_m : g.base_m + 0.12, { kind: 'terrace', fill: '#a98a5f', top: DECK, rail: true, roofs: g }));
      labels.push({ at: [(g.minX + g.maxX) / 2, (g.minY + g.maxY) / 2, g.top_m], text: 'Roof terrace' });
    });
  }
}

/* An enclosed hall with the roof off: floor, walls to the cutting height, doorways and window panes. */
function hallCut(d, c, z, solids) {
  const m = d.modules.find((x) => x.storey === 0);
  solids.push(solid(Model.connectionCorners(c), z - 0.2, z, { kind: 'floor', fill: tone(HALL, 0.7), top: '#ece6d6', rooms: homeRooms(d).filter((r) => r.connection === c.id), module: m, piles: true }));
  Model.hallWalls(c).forEach((w) => {
    let at = w.from; const put = (a, b, h, extra = {}) => { if (b - a > 0.02) solids.push(solid(w.strip(a, b), z + (extra.from || 0), z + h, { kind: 'wall', fill: HALL, top: '#4a4238', ...extra })); };
    w.openings.forEach((o) => { const a = o.position_m - o.width_m / 2, b = o.position_m + o.width_m / 2; put(at, a, CUT); if (o.type === 'sliding-door') put(a, b, CUT, { from: 0.05, kind: 'pane' }); if (o.type === 'window') { put(a, b, Math.min(CUT, o.sill_m)); if (o.sill_m < CUT - 0.15) put(a, b, CUT, { from: o.sill_m, kind: 'pane' }); } at = b; });
    put(at, w.to, CUT);
  });
}

/* The opening above a stair: treads going down into shade, with a guard on the open sides. */
function stairOpening(m, f, z, solids) {
  const [x, y] = f.position_m, [w, h] = f.size_m, alongX = f.down[1] === 'x', up = f.down[0] === '+' ? 1 : -1, len = alongX ? w : h, k = 6;
  for (let i = 0; i < k; i++) {
    const a = up * (-len / 2 + (i * len) / k), b = up * (-len / 2 + ((i + 1) * len) / k), lo = Math.min(a, b), hi = Math.max(a, b);
    solids.push(solid(alongX ? rect(m, x + lo, x + hi, y - h / 2, y + h / 2) : rect(m, x - w / 2, x + w / 2, y + lo, y + hi), z, z + 0.02, { kind: 'fixture', fill: tone('#a98a5f', 1.25 - 0.17 * i) }));
  }
  f.guard.forEach(([a, b]) => { const e = 0.02; solids.push(solid(rect(m, Math.min(a[0], b[0]) - e, Math.max(a[0], b[0]) + e, Math.min(a[1], b[1]) - e, Math.max(a[1], b[1]) + e), z, z + 1, { kind: 'guard' })); });
}

/* Steps of one stair flight, drawn up to the height where the walls are cut. */
function stairSteps(m, f, z, solids) {
  const [x, y] = f.position_m, [w, h] = f.size_m, [from, to] = f.rise_m;
  const alongX = f.direction[1] === 'x', up = f.direction[0] === '+' ? 1 : -1, len = alongX ? w : h;
  const count = f.steps || Math.max(1, Math.round((to - from) / 0.29)), tread = len / count;
  for (let i = 0; i < count; i++) {
    const a = up * (-len / 2 + i * tread), b = up * (-len / 2 + (i + 1) * tread), lo = Math.min(a, b), hi = Math.max(a, b);
    const box = alongX ? rect(m, x + lo, x + hi, y - h / 2, y + h / 2) : rect(m, x - w / 2, x + w / 2, y + lo, y + hi);
    const top = from + ((to - from) * (i + 1)) / count, under = f.steps ? Math.max(0, top - 0.4) : 0; /* recorded steps are open below */
    if (under < CUT - 0.02) solids.push(solid(box, z + under, z + Math.min(CUT, top), { kind: 'fixture', fill: '#a98a5f' }));
  }
}

/* Rooms from the authored interior where one exists, otherwise from the room bands. */
export function homeRooms(design) {
  const d = Schema.canonicalize(design);
  const authored = d.interior && d.interior.status === 'authored';
  const rooms = authored
    ? d.interior.rooms.map((r) => { const xs = r.polygon.map((p) => p[0]), ys = r.polygon.map((p) => p[1]); return { id: r.id, name: r.name, type: r.type, module: r.module, connection: r.connection, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; })
    : d.modules.flatMap((m) => m.zones.map((z) => ({ id: z.id, name: z.name, type: z.type, module: m.id, x0: -m.nominal.length_m / 2 + z.start_m, x1: Math.min(m.nominal.length_m / 2, -m.nominal.length_m / 2 + z.end_m) })));
  return rooms.map((r) => {
    const m = Model.moduleById(d, r.module);
    const half = m.nominal.width_m / 2 - 0.07, y0 = r.y0 ?? -half, y1 = r.y1 ?? half;
    return { ...r, y0, y1, storey: m.storey, length_m: r.x1 - r.x0, width_m: y1 - y0, mid: [(r.x0 + r.x1) / 2, (y0 + y1) / 2], short: r.name.replace(/ and .*/, '').replace(/^Upper (.)/, (_, c) => c.toUpperCase()) };
  });
}

function decals(m, face, S) {
  const z = Model.moduleBase(m); let frame = '', glass = '', door = '', bars = '';
  m.openings.filter((o) => o.face === face && o.type !== 'opening').forEach((o) => {
    const a = onFace(m, face, o.position_m - o.width_m / 2), b = onFace(m, face, o.position_m + o.width_m / 2), z0 = z + o.sill_m + 0.05, z1 = z0 + o.height_m;
    const at = (t, h) => S([...mix(a, b, t), z0 + (z1 - z0) * h]);
    const path = `M${[at(0, 0), at(1, 0), at(1, 1), at(0, 1)].map((p) => p.join(' ')).join('L')}Z`;
    if (o.type === 'door') door += path; else glass += path;
    if (o.type === 'door') return;
    const bays = Math.max(1, Math.round(o.width_m / 0.95));
    for (let i = 1; i < bays; i++) bars += `M${at(i / bays, 0).join(' ')}L${at(i / bays, 1).join(' ')}`;
  });
  if (glass) frame += `<path d="${glass}" fill="${GLASS}" stroke="#2b3632" stroke-width="2"/>`;
  if (bars) frame += `<path d="${bars}" stroke="#2b3632" stroke-width="1.4"/>`;
  if (door) frame += `<path d="${door}" fill="#c8923f" stroke="#2b3632" stroke-width="2"/>`;
  return frame;
}

/* Doors and windows on the outside of an enclosed hall. */
function hallDecals(s, face, S) {
  const w = Model.hallWalls(s.hall).find((x) => x.face === face);
  if (!w) return '';
  const z = s.zFloor;
  return w.openings.map((o) => {
    const q = w.strip(o.position_m - o.width_m / 2, o.position_m + o.width_m / 2), [a, b] = { north: [q[0], q[1]], east: [q[1], q[2]], south: [q[3], q[2]], west: [q[0], q[3]] }[face];
    const at = (p, h) => S([p[0], p[1], h]).join(' '), z0 = z + o.sill_m + 0.05;
    return `<path d="M${[at(a, z0), at(b, z0), at(b, z0 + o.height_m), at(a, z0 + o.height_m)].join('L')}Z" fill="${o.type === 'door' ? '#c8923f' : GLASS}" stroke="#2b3632" stroke-width="2"/>${o.type === 'sliding-door' ? `<path d="M${at(mix(a, b, 0.5), z0)}L${at(mix(a, b, 0.5), z0 + o.height_m)}" stroke="#2b3632" stroke-width="1.4"/>` : ''}`;
  }).join('');
}

function paint(s, S, view, light) {
  const show = s.faces.filter((f) => dot(f.normal, view) > 0.001);
  const line = (a, b) => `M${S(a).join(' ')}L${S(b).join(' ')}`;
  const poly = (pts) => 'M' + pts.map((p) => S(p).join(' ')).join('L') + 'Z';
  const lit = (f) => 0.62 + 0.5 * Math.max(0, dot(f.normal, light));
  let out = '';
  const low = s.pts.slice(0, s.pts.length / 2), high = s.pts.slice(s.pts.length / 2);
  if (s.piles || s.posts) {
    const spots = low.length === 4 && s.piles ? [...low, mix(low[0], low[1], 0.5), mix(low[2], low[3], 0.5)] : low;
    const c = s.mid; let legs = '';
    spots.forEach((p) => { const q = mix(p, [c[0], c[1], p[2]], 0.04); if (q[2] > 0.05) legs += line([q[0], q[1], 0], q); });
    if (legs) out += `<path d="${legs}" stroke="#4d5a55" stroke-width="${s.piles ? 4 : 2.6}"/>`;
  }
  if (s.kind === 'guard') {
    const long = Math.abs(low[1][0] - low[0][0]) + Math.abs(low[1][1] - low[0][1]) > Math.abs(low[2][0] - low[1][0]) + Math.abs(low[2][1] - low[1][1]);
    const a = low[0], b = long ? low[1] : low[3], up = (p, h) => [p[0], p[1], p[2] + h], k = Math.max(1, Math.round(Math.hypot(...sub(a, b)) / 0.5));
    let q = line(up(a, 1), up(b, 1)) + line(up(a, 0.5), up(b, 0.5));
    for (let i = 0; i <= k; i++) q += line(mix(a, b, i / k), up(mix(a, b, i / k), 1));
    return `<path d="${q}" stroke="#39433f" stroke-width="1.8" fill="none"/>`;
  }
  if (s.stand) out += `<path d="${s.pts.slice(0, 4).map((p) => line([p[0], p[1], 0], p)).join('')}" stroke="#5d6f6a" stroke-width="2.6"/>`;
  if (s.kind === 'glass') {
    const back = s.faces.filter((f) => typeof f.side === 'number' && dot(f.normal, view) <= 0.001);
    const bars = (f, k) => { let q = ''; for (let i = 0; i <= k; i++) q += line(mix(f.pts[0], f.pts[1], i / k), mix(f.pts[3], f.pts[2], i / k)); return q + line(f.pts[3], f.pts[2]) + line(f.pts[0], f.pts[1]); };
    out += `<path d="${back.map((f) => bars(f, 3)).join('')}" stroke="#5f8790" stroke-width="1" fill="none"/>`;
    show.forEach((f) => {
      if (f.side === 'top') { if (!s.roofed && !s.open) out += `<path d="${poly(f.pts)}" fill="#c4e2e7" fill-opacity=".85" stroke="#2b4a50" stroke-width="2"/>`; return; }
      out += `<path d="${poly(f.pts)}" fill="${GLASS}" fill-opacity="${s.open ? 0.3 : 0.5}" stroke="none"/><path d="${bars(f, 3)}" stroke="#2b4a50" stroke-width="1.8" fill="none"/>`;
    });
    return out;
  }
  show.forEach((f) => {
    const top = f.side === 'top', base = top && s.top ? s.top : s.fill;
    const thin = ['roof', 'deck', 'terrace', 'post', 'solar', 'floor', 'wall', 'pane'].includes(s.kind);
    if (s.kind === 'pane') { out += `<path d="${poly(f.pts)}" fill="${GLASS}" fill-opacity=".75" stroke="#2b3632" stroke-width=".8"/>`; return; }
    out += `<path d="${poly(f.pts)}" fill="${top && s.top ? base : tone(base, lit(f))}"${thin ? '' : ' stroke-width="1.1"'}/>`;
    if ((s.kind === 'module' || s.kind === 'pier') && !top && f.side !== 'bottom') {
      const w = Math.hypot(...sub(f.pts[1], f.pts[0])), k = Math.round(w / (s.kind === 'pier' ? 0.24 : 0.42)); let q = '';
      for (let i = 1; i < k; i++) q += line(mix(f.pts[0], f.pts[1], i / k), mix(f.pts[3], f.pts[2], i / k));
      out += `<path d="${q}" stroke="${tone(base, lit(f) * 0.8)}" stroke-width="1"/>`;
      if (s.module && FACE[f.side] !== s.bare && (!s.only || FACE[f.side] === s.only)) out += decals(s.module, FACE[f.side], S);
      if (s.hall) out += hallDecals(s, FACE[f.side], S);
    }
    const front = s.fan || s.doors;
    if (front && FACE[f.side] === front) {
      const at = (u, v) => mix(mix(f.pts[0], f.pts[1], u), mix(f.pts[3], f.pts[2], u), v), ring = Array.from({ length: 16 }, (_, i) => at(0.4 + 0.3 * Math.cos(i * Math.PI / 8), 0.5 + 0.36 * Math.sin(i * Math.PI / 8)));
      out += s.fan ? `<path d="${poly(ring)}" fill="#6f7d78" stroke="#2b3632" stroke-width="1.2"/>` : `<path d="${line(at(0.5, 0.04), at(0.5, 0.96))}" stroke="#d9e6ec" stroke-width="1.6"/>`;
    }
    if (s.steps && top) { let q = ''; for (let i = 1; i < s.steps; i++) q += line(mix(f.pts[0], f.pts[1], i / s.steps), mix(f.pts[3], f.pts[2], i / s.steps)); out += `<path d="${q}" stroke="#6b5233" stroke-width="1.4"/>`; }
    if (s.cells && top) { let q = ''; for (let i = 1; i < s.cells; i++) q += line(mix(f.pts[0], f.pts[1], i / s.cells), mix(f.pts[3], f.pts[2], i / s.cells)); out += `<path d="${q}" stroke="#7fa6b5" stroke-width="1"/>`; }
    if (s.sedum && top) { let q = ''; for (let i = 0; i < 26; i++) { const p = S(mix(mix(f.pts[0], f.pts[1], (i * 0.618) % 1 * 0.94 + 0.03), mix(f.pts[3], f.pts[2], (i * 0.618) % 1 * 0.94 + 0.03), (i * 0.37) % 1 * 0.84 + 0.08)); q += `M${p.join(' ')}h3`; } out += `<path d="${q}" stroke="#5f8248" stroke-width="3" stroke-linecap="round"/>`; }
  });
  if (s.rooms) s.rooms.forEach((r) => {
    const m = r.module && s.host(r.module), W = m.nominal.width_m / 2 - 0.1, z = Model.moduleBase(m);
    out += `<path id="${esc(r.id)}" data-room="${esc(r.id)}" d="${poly(rect(m, r.x0, r.x1, r.connection ? r.y0 : Math.max(-W, r.y0), r.connection ? r.y1 : Math.min(W, r.y1)).map((p) => [...p, z]))}" fill="${ROOM[r.type] || '#e8e2d2'}" stroke="#7d7461" stroke-width=".9"/>`;
  });
  if (s.kind === 'stair') {
    const up = (v, h) => [v[0], v[1], v[2] + h];
    const sides = s.rise ? [[0, 1], [3, 2]] : [];
    let q = ''; sides.forEach(([a, b]) => { q += line(up(high[a], 0.95), up(high[b], 0.95)); for (let j = 0; j <= 4; j++) q += line(mix(high[a], high[b], j / 4), up(mix(high[a], high[b], j / 4), 0.95)); });
    if (q) out += `<path d="${q}" stroke="#39433f" stroke-width="1.6" fill="none"/>`;
  }
  if (s.rail) {
    let q = ''; const cut = s.railOpen;
    high.flatMap((a, i) => { const b = high[(i + 1) % 4]; return i === cut ? [] : s.gate && i === s.gate.edge ? [[a, mix(a, b, s.gate.from)], [mix(a, b, s.gate.until), b]] : [[a, b]]; }).forEach(([p, r]) => { const up = (v, h) => [v[0], v[1], v[2] + h]; q += line(up(p, 1.05), up(r, 1.05)) + line(up(p, 0.55), up(r, 0.55)); const k = Math.max(1, Math.round(Math.hypot(...sub(r, p)) / 1.2)); for (let j = 0; j <= k; j++) q += line(mix(p, r, j / k), up(mix(p, r, j / k), 1.05)); });
    out += `<path d="${q}" stroke="#39433f" stroke-width="1.6" fill="none"/>`;
  }
  return out;
}

/* One tree outline, reused at different sizes and colours. Drawn 100 units tall from its tip. */
const CONIFER = '<symbol id="c" overflow="visible"><path d="M0 0l11 34h-4l9 28h-5l9 28h-40l9-28h-5l9-28h-4z"/><path d="M0 90v10" stroke="#5b4a35" stroke-width="2"/></symbol>';
function conifer(x, y, h, c) { return `<use href="#c" fill="${c}" transform="translate(${n(x)} ${n(y - h)})scale(${Math.round(h) / 100})"/>`; }

/*
 * options.turn    camera direction in degrees; 0 looks at the principal facade
 *                 square on, positive values move the camera to the west.
 * options.storey  draw this storey with its walls cut at 1.2 m.
 */
export function homePortrait(design, options = {}) {
  const d = Schema.canonicalize(design);
  const cut = Number.isInteger(options.storey), W = options.width || 960;
  let H = options.height || 600;
  const cam = camera(options.turn == null ? 30 : options.turn, cut ? CUT_LIFT : LIFT);
  const solids = [], labels = [];
  if (cut) buildCut(d, options.storey, solids, labels); else buildWhole(d, solids);
  const flat = solids.flatMap((s) => { const q = s.pts.map(cam.flat); s.box = [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))]; return q; });
  const lo = [0, 1].map((i) => Math.min(...flat.map((p) => p[i]))), hi = [0, 1].map((i) => Math.max(...flat.map((p) => p[i])));
  const k = Math.min((W - 90) / (hi[0] - lo[0]), (H - (cut ? 80 : 150)) / (hi[1] - lo[1]), cut ? 80 : 62);
  if (cut) H = Math.round((hi[1] - lo[1]) * k + 80);
  const ox = W / 2 - (lo[0] + hi[0]) / 2 * k, oy = H / 2 + (cut ? 0 : 26) - (lo[1] + hi[1]) / 2 * k;
  const S = (p) => { const q = cam.flat(p); return [n(ox + q[0] * k), n(oy + q[1] * k)]; };
  const id = options.id || `${d.id}-${cut ? 'level-' + options.storey : 'portrait'}`;
  const light = unit([cam.view[0] * 0.95 - cam.right[0] * 0.5, cam.view[1] * 0.95 - cam.right[1] * 0.5, 0.8]);
  solids.forEach((s) => { s.host = (mid) => Model.moduleById(d, mid); if (s.rail) s.railOpen = s.roofs.maxX <= d.modules[1].position_m[0] ? 1 : 3; if (s.rail && (d.external_stairs || []).some((e) => e.serves === 'Roof terrace')) { const y = d.external_stairs[0].landings[0].center_m[1], span = s.roofs.maxY - s.roofs.minY; s.gate = { edge: 3, from: (s.roofs.maxY - y - 0.5) / span, until: (s.roofs.maxY - y + 0.5) / span }; } /* the outside stair arrives here */ });
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${id}-t ${id}-d"><title id="${id}-t">${esc(options.title || d.name)}</title><desc id="${id}-d">${esc(options.description || d.tagline)} Concept drawing, not for construction. Containers Hamlet, CC BY-SA 4.0.</desc>`];
  /* The address fragment names the room to highlight, for example inside-0.svg#w-bed. */
  if (cut) out.push(`<style>path:target{fill:#ffd34d;stroke:#1d392c;stroke-width:5}</style><rect width="${W}" height="${H}" fill="#faf8f2"/>`);
  else {
    const ground = oy + cam.flat([0, 0, 0])[1] * k, horizon = n(Math.min(H * 0.46, ground - 60));
    out.push(CONIFER);
    out.push(`<rect width="${W}" height="${H}" fill="#e9eee2"/>`);
    if (options.water) out.push(`<path d="M0 ${n(horizon - 26)}H${W}V${n(horizon + 14)}H0Z" fill="#bfd8de"/><path d="M0 ${n(horizon - 26)}q${n(W * 0.2)} -26 ${n(W * 0.42)} -8t${n(W * 0.58)} 2V${n(horizon - 24)}H0Z" fill="#a9bfae"/>`);
    out.push(`<path d="M0 ${n(horizon + 6)}Q${W / 2} ${n(horizon - 18)} ${W} ${n(horizon + 6)}V${H}H0Z" fill="#cfdbb9"/>`);
    let a = d.visual_seed || 7; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
    for (let i = 0; i < 22; i++) { const x = (i + rnd()) * W / 22, edge = Math.abs(x / W - 0.5) * 2; if (options.water && edge < 0.35 && i % 3) continue; out.push(conifer(x, horizon + 6 + edge * 34 * rnd(), 110 + rnd() * 90 + edge * 70, ['#5d7d62', '#6d8b6c', '#4c6d55'][i % 3])); }
  }
  const shade = d.modules.map((m) => Energy.skinCorners(m).map((p) => { const lift = m.storey ? 1.6 : 0.5; return [p[0] - light[0] * lift, p[1] - light[1] * lift, 0]; }));
  out.push(`<path d="${shade.map((q) => 'M' + q.map((p) => S(p).join(' ')).join('L') + 'Z').join('')}" fill="#5f6f4c" fill-opacity=".3"/>`);
  /* Face outlines are set once here, not on every face, to keep the files small. */
  out.push('<g stroke="#2f2a24" stroke-width=".8" stroke-linejoin="round">');
  paintOrder(solids, cam.view).forEach((s) => out.push(paint(s, S, cam.view, light)));
  out.push('</g>');
  /* Move a label down a line when it would cover its neighbour. */
  const placed = labels.map((l) => { const p = S(l.at); return { x: p[0], y: n(p[1] + 5), w: l.text.length * 9 + 8, text: l.text }; });
  placed.sort((a, b) => a.x - b.x).forEach((l, i) => { for (let t = 0; t < 4 && placed.slice(0, i).some((q) => Math.abs(q.x - l.x) < (q.w + l.w) / 2 && Math.abs(q.y - l.y) < 19); t++) l.y = n(l.y + 19); });
  if (labels.length) out.push(`<g font-family="system-ui, sans-serif" font-size="17" font-weight="700" text-anchor="middle" fill="#1d392c" stroke="#fff" stroke-width="4" stroke-linejoin="round" paint-order="stroke">${placed.map((l) => `<text x="${l.x}" y="${l.y}">${esc(l.text)}</text>`).join('')}</g>`);
  out.push('</svg>');
  return out.join('\n') + '\n';
}
