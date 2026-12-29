/*
 * Building elements for the CAD downloads of the six homes.
 *
 * homeElements() turns a Design Lab home into named parts: walls with layers,
 * floors, roofs, doors, windows, rooms, stairs and fittings. ifc.mjs and
 * dxf.mjs write those parts to files. Nothing is measured from a picture, so
 * the CAD files and the drawings share one source.
 *
 * CAD axes: metres, X east, Y north, Z up. The design object has Y south, so
 * Y and the turning direction change sign here and nowhere else.
 *
 * Code licence: AGPL-3.0-or-later. Generated models: CC BY-SA 4.0.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Model = require('../../site/js/design-model.js');
const Schema = require('../../site/js/design-schema.js');
const Energy = require('../../site/js/design-energy.js');

import { atOpening } from './home-portrait.mjs';

const RAD = Math.PI / 180;
export const LINING = 0.07; /* steel face to room face, from the authored rooms */
export const CUT = 1.2;
const PARTITION_DOOR_H = 2.03, HANDRAIL = 0.95, GUARD = 1.05;

/* A frame is a point and a turn about the vertical axis. */
export const WORLD = { o: [0, 0, 0], a: 0 };
export const toWorld = (f, p) => { const c = Math.cos(f.a), s = Math.sin(f.a); return [f.o[0] + p[0] * c - p[1] * s, f.o[1] + p[0] * s + p[1] * c, f.o[2] + (p[2] || 0)]; };
export const toLocal = (f, p) => { const c = Math.cos(f.a), s = Math.sin(f.a), x = p[0] - f.o[0], y = p[1] - f.o[1]; return [x * c + y * s, -x * s + y * c, (p[2] || 0) - f.o[2]]; };
const flip = (p) => [p[0], -p[1], ...p.slice(2)];
const box = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const area = (q) => q.reduce((t, p, i) => { const r = q[(i + 1) % q.length]; return t + p[0] * r[1] - r[0] * p[1]; }, 0) / 2;
export const ccw = (q) => (area(q) < 0 ? q.slice().reverse() : q);

/* Extrusions. Every item is { o, z, x, profile, holes, depth, colour }. */
const up = (outline, z0, z1, colour, holes) => ({ o: [0, 0, z0], z: [0, 0, 1], x: [1, 0, 0], profile: ccw(outline), holes, depth: z1 - z0, colour });
/* A (y, z) shape pushed along x, used for sloping roofs and stairs. */
const along = (yz, x0, x1, colour) => ({ o: [x0, 0, 0], z: [1, 0, 0], x: [0, 1, 0], profile: ccw(yz), depth: x1 - x0, colour });
/* An (x, z) shape pushed along y, used for frames and panes in a wall. */
const across = (xz, y0, y1, colour, holes) => ({ o: [0, y1, 0], z: [0, -1, 0], x: [1, 0, 0], profile: ccw(xz), holes, depth: y1 - y0, colour });
/* A square bar between two points. */
function bar(a, b, w, colour) {
  const d = b.map((v, i) => v - a[i]), L = Math.hypot(...d), z = d.map((v) => v / L);
  const h = Math.hypot(z[0], z[1]), x = h < 1e-6 ? [1, 0, 0] : [-z[1] / h, z[0] / h, 0];
  return { o: a, z, x, profile: box(-w / 2, w / 2, -w / 2, w / 2), depth: L, colour };
}

const COLOUR = { glass: '#a9d3dc', frame: '#2b3632', door: '#c8923f', deck: '#c79f6b', floor: '#dcd2bb', partition: '#e4dcc9', steel: '#5d6f6a', post: '#7a5f41', rail: '#39433f', solar: '#1d4a60', stair: '#a98a5f', dark: '#3b3a35' };
const FITTING = {
  bed: ['IfcFurniture', 0.5, 'BED', '#8d9fb0'], sofa: ['IfcFurniture', 0.45, 'SOFA', '#8d9fb0'], table: ['IfcFurniture', 0.72, 'TABLE', '#b98d5c'], desk: ['IfcFurniture', 0.74, 'DESK', '#b98d5c'],
  wardrobe: ['IfcFurniture', 2, 'FILECABINET', '#b98d5c'], counter: ['IfcFurniture', 0.9, 'NOTDEFINED', '#b98d5c'], heater: ['IfcSpaceHeater', 0.6, 'CONVECTOR', '#e2703a'], 'electric-heater': ['IfcSpaceHeater', 0.65, 'RADIATOR', '#f0b48a', 0.15], 'electrical-panel': ['IfcElectricDistributionBoard', 1.5, 'DISTRIBUTIONBOARD', '#2f6a86', 0.6],
  wc: ['IfcSanitaryTerminal', 0.42, 'TOILETPAN', '#f4f6f4'], sink: ['IfcSanitaryTerminal', 0.8, 'WASHHANDBASIN', '#f4f6f4'], shower: ['IfcSanitaryTerminal', 0.06, 'SHOWER', '#f4f6f4']
};
const sentence = (s) => { const t = s.replace(/-/g, ' '); return t[0].toUpperCase() + t.slice(1); };

function wallLayers(d) {
  const steel = d.envelope.layers.filter((l) => ['structure', 'air/vapour'].includes(l.role)), rest = d.envelope.layers.filter((l) => !steel.includes(l));
  const lining = LINING * 1000 - steel.reduce((t, l) => t + l.thickness_mm, 0);
  return [{ material: 'interior lining and steel corrugation zone (not detailed)', thickness_mm: lining, role: 'lining' }, ...steel, ...rest];
}

export function homeElements(design) {
  const d = Schema.canonicalize(design), out = [], u = d.energy.thermal.u_values;
  const rg = Model.roofGeometry(d), roofs = rg.segments || [rg];
  const roofColour = d.roof_form.colour || '#2f5a49';
  const add = (e) => { const x = { storey: 0, frame: WORLD, items: [], openings: [], plan: [], psets: {}, attrs: {}, ...e }; out.push(x); return x; };
  const interior = d.interior, room = Object.fromEntries(interior.rooms.map((r) => [r.id, r]));
  const layers = wallLayers(d);
  const slabLayer = (material, m) => [{ material, thickness_mm: Math.round(m * 1000), role: 'insulation' }];

  const frameOf = (m) => ({ o: [m.position_m[0], -m.position_m[1], Model.moduleBase(m)], a: -(m.rotation_deg || 0) * RAD });
  const topFrame = (m, z) => ({ ...frameOf(m), o: [m.position_m[0], -m.position_m[1], z] });

  /* A door, window or clear opening: a hole in the wall and what fills it. */
  function openingIn(wall, id, name, type, s, w, h, sill, thick, extra = {}) {
    /* source positions are rounded, so a door can sit a millimetre or two past the wall end */
    s = Math.min(Math.max(s, w / 2), wall.length - w / 2);
    const hole = { id, name, x: s, sill, width: w, height: h, frame: { o: [s, 0, sill], a: 0 }, items: [across(box(-w / 2, w / 2, 0, h), 0, thick, null)] };
    if (type !== 'opening') {
      const f = Math.min(0.07, w / 6), y0 = thick > 0.2 ? 0.17 : 0, y1 = thick > 0.2 ? 0.27 : thick, mid = (y0 + y1) / 2;
      const ring = across(box(-w / 2, w / 2, 0, h), y0, y1, COLOUR.frame, [box(-w / 2 + f, w / 2 - f, f, h - f)]);
      const solidLeaf = type === 'door' || type === 'swing';
      const pane = across(box(-w / 2 + f, w / 2 - f, f, h - f), mid - 0.02, mid + 0.02, solidLeaf ? COLOUR.door : COLOUR.glass);
      const bays = type === 'window' ? 1 : Math.max(2, Math.round(w / 1.2)), bars = [];
      if (type === 'sliding-door') for (let i = 1; i < bays; i++) { const x = -w / 2 + (i * w) / bays; bars.push(across(box(x - 0.03, x + 0.03, f, h - f), y0, y1, COLOUR.frame)); }
      hole.fill = { cls: type === 'window' ? 'IfcWindow' : 'IfcDoor', id: `${id}-fill`, name, type, width: w, height: h, items: [ring, pane, ...bars], uValue: extra.inside ? null : type === 'window' || type === 'sliding-door' ? u.window : u.door, external: !extra.inside, note: extra.note };
    }
    wall.openings.push(hole);
  }

  d.modules.forEach((m, mi) => {
    const L = m.nominal.length_m / 2, W = m.nominal.width_m / 2, e = Energy.skinOf(m), F = frameOf(m), base = Model.moduleBase(m), H = Model.moduleTop(m) - base;
    const st = m.storey, label = `Container ${mi + 1}`, li = LINING, ew = Energy.skinAt(m, 'west'), ee = Energy.skinAt(m, 'east'), full = box(-L - ew, L + ee, -W - Energy.skinAt(m, 'south'), W + Energy.skinAt(m, 'north')), bare = Energy.skinStrip(m);
    const place = (x, y, a) => ({ o: toWorld(F, [x, y, 0]), a: F.a + a });
    /* Wall frame: x along the wall, y from the room face outwards. */
    const WALLS = {
      north: { f: place(-L - ew, W - li, 0), len: 2 * L + ew + ee, at: (p) => p + ew },
      south: { f: place(L + ee, -W + li, Math.PI), len: 2 * L + ew + ee, at: (p) => 2 * L - p + ee }
    };
    const side = 2 * (W - li);
    WALLS.east = { f: place(L - li, W - li, -Math.PI / 2), len: side, at: (p) => p - li };
    WALLS.west = { f: place(-L + li, -W + li, Math.PI / 2), len: side, at: (p) => 2 * W - p - li };
    for (const face of ['north', 'east', 'south', 'west']) {
      const joint = face === m.shared_face, w = WALLS[face], t = li + (joint ? 0 : e);
      const wall = add({ cls: 'IfcWall', id: `${m.id}-wall-${face}`, name: `${label}, ${face} wall${joint ? (m.shared_m ? ', shared with the other container' : ', shared with the hall') : ''}`, storey: st, frame: w.f, length: w.len, thickness: t, height: H, layers: joint ? [{ material: 'steel container wall and lining (not detailed)', thickness_mm: li * 1000, role: 'wall' }] : layers, items: [up(box(0, w.len, 0, t), 0, H, m.cladding.colour)], uValue: joint ? undefined : u.wall, external: !joint, attrs: { predefined: 'SOLIDWALL' }, plan: [{ wall: true }] });
      m.openings.filter((o) => o.face === face).forEach((o) => {
        /* a room door drawn at an open container end belongs in that opening */
        const end = face === 'east' ? 1 : face === 'west' ? -1 : 0;
        const link = o.type === 'opening' && end && interior.partitions.find((p) => p.module === m.id && p.from[0] === p.to[0] && Math.abs(p.from[0] - end * L) < 0.3)
          || (joint && o.type === 'opening' && interior.partitions.find((p) => p.module === m.id && atOpening(m, p) && o.position_m - L > Math.min(p.from[0], p.to[0]) && o.position_m - L < Math.max(p.from[0], p.to[0])));
        const s = w.at(o.position_m);
        openingIn(wall, `${m.id}-${o.id}`, link ? o.name.replace(/^Opening/, 'Door') : o.name, link ? 'door' : o.type, s, o.width_m, o.height_m, o.sill_m, t);
      });
    }

    if (bare) {
      /* Insulation where this container runs past the other one, built around any door */
      const cuts = m.openings.filter((o) => o.face === m.shared_face && o.type !== 'opening').map((o) => ({ a: o.position_m - L - o.width_m / 2, b: o.position_m - L + o.width_m / 2, z0: o.sill_m, z1: o.sill_m + o.height_m })).filter((c) => c.a > bare.x0 && c.b < bare.x1).sort((p, q) => p.a - q.a), items = []; let at = bare.x0;
      const put = (a, b, z0, z1) => { if (b - a > 0.01 && z1 - z0 > 0.01) items.push(up(box(a, b, -bare.y1, -bare.y0), z0, z1, m.cladding.colour)); };
      cuts.forEach((c) => { put(at, c.a, 0, H); put(c.a, c.b, 0, c.z0); put(c.a, c.b, c.z1, H); at = c.b; }); put(at, bare.x1, 0, H);
      add({ cls: 'IfcCovering', id: `${m.id}-skin-${m.shared_face}`, name: `${label}, ${m.shared_face} insulation past the other container`, storey: st, frame: F, items, layers: layers.slice(1), uValue: u.wall, external: true, attrs: { predefined: 'CLADDING' }, plan: [bare.x0, ...cuts.flatMap((c) => [c.a, c.b]), bare.x1].reduce((l, x, i, all) => (i % 2 ? [...l, { layer: 'A-WALL', poly: box(all[i - 1], x, -bare.y1, -bare.y0) }] : l), []) });
      const strip = box(bare.x0, bare.x1, -bare.y1, -bare.y0);
      add({ cls: 'IfcCovering', id: `${m.id}-skin-floor`, name: `${label}, insulation under and over that part`, storey: st, frame: F, items: [up(strip, -m.insulation.floor_mm / 1000, 0, COLOUR.floor), up(strip, H, H + m.insulation.roof_mm / 1000, m.cladding.colour)], material: 'insulation (not detailed)', external: true, attrs: { predefined: 'INSULATION' } });
    }

    /* Floor. Ground floors carry foam board below; upper floors get soffits. */
    if (!st) add({ cls: 'IfcSlab', id: `${m.id}-floor`, name: `${label}, floor insulation`, storey: st, frame: F, items: [up(full, -m.insulation.floor_mm / 1000, 0, COLOUR.floor)], layers: slabLayer('foil-faced foam board', m.insulation.floor_mm / 1000), uValue: u.floor, external: true, attrs: { predefined: 'FLOOR' } });
    if (m.insulation.roof_mm && !m.insulation.lower_roof_mm) add({ cls: 'IfcSlab', id: `${m.id}-roof-insulation`, name: `${label}, roof insulation`, storey: st, frame: F, items: [up(full, H, H + m.insulation.roof_mm / 1000, m.cladding.colour)], layers: slabLayer('wood-fibre board', m.insulation.roof_mm / 1000), uValue: u.roof, external: true, attrs: { predefined: 'ROOF' } });

    /* Piles: only the part above the ground is known. */
    if (!st) [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]].forEach(([i, j], k) => {
      const x = i * (L - 0.1), y = j * (W - 0.1), z = base - m.insulation.floor_mm / 1000;
      add({ cls: 'IfcPile', id: `${m.id}-pile-${k + 1}`, name: `${label}, pile ${k + 1} (above ground only)`, storey: st, frame: { ...F, o: toWorld({ ...F, o: [F.o[0], F.o[1], 0] }, [x, y, 0]) }, items: [up(box(-0.06, 0.06, -0.06, 0.06), 0, z, COLOUR.steel)], attrs: { predefined: 'NOTDEFINED' }, material: 'steel pile (not designed)', plan: [{ layer: 'A-FNDN', poly: box(-0.06, 0.06, -0.06, 0.06) }] });
    });

    /* Rooms */
    interior.rooms.filter((r) => r.module === m.id).forEach((r) => {
      const q = r.polygon.map(flip), xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
      const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
      add({ cls: 'IfcSpace', id: `room-${r.id}`, name: r.name, storey: st, frame: F, items: [up(q, 0, H, null)], area: Math.abs(area(q)), height: H, plan: [{ room: r.name, at: mid, area: Math.abs(area(q)), w: Math.max(...xs) - Math.min(...xs), d: Math.max(...ys) - Math.min(...ys) }] });
    });

    /* Partitions, trimmed where one meets the middle of another */
    const parts = interior.partitions.filter((p) => p.module === m.id && !atOpening(m, p));
    parts.forEach((p, i) => {
      const t = p.thickness_m || 0.1, a = flip(p.from), b = flip(p.to), len = Math.hypot(b[0] - a[0], b[1] - a[1]), dir = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const meets = (pt) => parts.some((q, j) => {
        if (j === i) return false;
        const c = flip(q.from), f = flip(q.to), l = Math.hypot(f[0] - c[0], f[1] - c[1]), g = [(f[0] - c[0]) / l, (f[1] - c[1]) / l];
        if (Math.abs(g[0] * dir[0] + g[1] * dir[1]) > 0.1) return false;
        const s = (pt[0] - c[0]) * g[0] + (pt[1] - c[1]) * g[1], off = Math.abs(-(pt[0] - c[0]) * g[1] + (pt[1] - c[1]) * g[0]);
        return off < 0.01 && s > -0.01 && s < l + 0.01 && (j < i || (s > 0.06 && s < l - 0.06));
      });
      const s0 = meets(a) ? t / 2 : 0, s1 = meets(b) ? t / 2 : 0, run = len - s0 - s1;
      const ang = Math.atan2(dir[1], dir[0]), o = [a[0] + dir[0] * s0 + dir[1] * t / 2, a[1] + dir[1] * s0 - dir[0] * t / 2];
      const wall = add({ cls: 'IfcWall', id: `partition-${p.id}`, name: `Partition ${p.id}`, storey: st, frame: place(o[0], o[1], ang), length: run, thickness: t, height: H, layers: [{ material: 'interior partition (not detailed)', thickness_mm: t * 1000, role: 'partition' }], items: [up(box(0, run, 0, t), 0, H, COLOUR.partition)], external: false, attrs: { predefined: 'PARTITIONING' }, plan: [{ wall: true, inside: true }] });
      interior.doors.filter((x) => x.partition === p.id).forEach((x) => openingIn(wall, `door-${x.id}`, `Door, ${x.connects.map((c) => (room[c] ? room[c].name : c).toLowerCase()).join(' to ')}`, x.type, len * x.position_m - s0, x.width_m, PARTITION_DOOR_H, 0, t, { inside: true, note: 'Hinge side and height are assumed.' }));
    });

    /* Fittings */
    interior.fixtures.filter((f) => room[f.room].module === m.id && FITTING[f.type]).forEach((f) => {
      const [cls, h, predefined, colour, low = 0] = FITTING[f.type], [w, dp] = f.size_m;
      const q = box(-w / 2, w / 2, -dp / 2, dp / 2);
      add({ cls, id: `fitting-${f.id}`, name: `${sentence(f.type)}, ${room[f.room].name.toLowerCase()}`, storey: st, frame: place(f.position_m[0], -f.position_m[1], -(f.rotation_deg || 0) * RAD), items: [up(q, low, h, colour)], attrs: { predefined }, note: f.watts ? `Electric heater, ${f.watts} W` : undefined, plan: [{ layer: /^electric/.test(f.type) ? 'A-POWR' : 'A-FURN', poly: q, text: f.type }] });
    });
  });

  /* Inside stairs. Flights with recorded steps are used as they are; the floor above is the last step. Older ones are stretched to meet the upper floor. */
  const flights = interior.fixtures.filter((f) => f.type === 'stair');
  if (flights.length) {
    const lower = d.modules.find((m) => m.id === room[flights[0].room].module), upper = d.modules.find((m) => m.storey === 1);
    const F = frameOf(lower), toFloor = Model.moduleBase(upper) - Model.moduleBase(lower), drawn = Math.max(...flights.map((f) => f.rise_m[1])), fixed = flights.every((f) => f.steps), k = fixed ? 1 : toFloor / drawn;
    const riser = toFloor / Math.round(toFloor / 0.2);
    flights.forEach((f) => {
      const from = f.rise_m[0] * k, to = f.rise_m[1] * k, alongX = f.direction[1] === 'x', sign = f.direction[0] === '+' ? 1 : -1;
      const len = alongX ? f.size_m[0] : f.size_m[1], w = alongX ? f.size_m[1] : f.size_m[0];
      const count = f.steps || Math.max(1, Math.round((to - from) / riser)), going = len / count, rise = (to - from) / count;
      /* design y is south, so "-y" climbs north */
      const ang = alongX ? (sign > 0 ? 0 : Math.PI) : sign > 0 ? -Math.PI / 2 : Math.PI / 2;
      const local = { o: toWorld(F, [f.position_m[0], -f.position_m[1], 0]), a: F.a + ang };
      const WAIST = 0.2, foot = fixed ? from - WAIST + rise : 0, head = fixed ? to - WAIST : 0, bottom = Math.max(0, head), cross = foot < 0 && head > 0 ? -len / 2 + (len * -foot) / (head - foot) : null;
      const xz = [...(cross == null ? [] : [[cross, 0]]), [-len / 2, Math.max(0, foot)]];
      for (let i = 0; i < count; i++) xz.push([-len / 2 + i * going, from + (i + 1) * rise], [-len / 2 + (i + 1) * going, from + (i + 1) * rise]);
      xz.push([len / 2, bottom]);
      const lines = Array.from({ length: count - 1 }, (_, i) => { const x = -len / 2 + (i + 1) * going; return [[x, -w / 2], [x, w / 2]]; });
      const landing = count === 1;
      add({ cls: landing ? 'IfcSlab' : 'IfcStairFlight', id: `stair-${f.id}`, name: landing ? 'Inside stair landing' : 'Inside stair', storey: 0, frame: local, items: [across(xz, -w / 2, w / 2, COLOUR.stair)], material: 'timber (not designed)', attrs: landing ? { predefined: 'LANDING' } : { predefined: 'STRAIGHT', risers: count, riser: rise, tread: going }, external: false,
        note: fixed ? 'Concept stair. Structure, handrails and code acceptance are not designed or checked.' : `Drawn to climb ${drawn} m; stretched here to the ${toFloor.toFixed(3)} m between floors. Needs redesign before use.`,
        plan: [{ layer: 'A-STRS', poly: box(-len / 2, len / 2, -w / 2, w / 2), lines, arrow: landing ? null : [[-len / 2 + 0.1, 0], [len / 2 - 0.1, 0]], text: landing ? null : 'UP' }] });
    });
  }

  /* The floor zone between stacked containers, with the stair opening */
  const extent = (m) => { const c = Energy.skinCorners(m); return [Math.min(...c.map((p) => p[0])), Math.max(...c.map((p) => p[0])), Math.min(...c.map((p) => p[1])), Math.max(...c.map((p) => p[1]))]; };
  d.modules.filter((m) => m.storey > 0).forEach((upM) => {
    d.modules.filter((m) => m.storey === upM.storey - 1).forEach((low) => {
      const a = extent(upM), b = extent(low), q = [Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.min(a[3], b[3])];
      if (q[1] <= q[0] || q[3] <= q[2]) return;
      const F = frameOf(upM), z0 = Model.moduleTop(low), z1 = Model.moduleBase(upM), outline = box(q[0], q[1], -q[3], -q[2]);
      const slab = add({ cls: 'IfcSlab', id: `${upM.id}-floor-zone`, name: 'Floor zone between containers', storey: upM.storey, frame: { o: [0, 0, z1], a: 0 }, items: [up(outline, z0 - z1, 0, COLOUR.dark)], layers: [{ material: 'floor zone: bearing, frames and services (not designed)', thickness_mm: Math.round((z1 - z0) * 1000), role: 'floor' }], external: false, attrs: { predefined: 'FLOOR' } });
      interior.fixtures.filter((f) => f.type === 'stair-void' && room[f.room].module === upM.id).forEach((f) => {
        const at = toWorld(F, [f.position_m[0], -f.position_m[1], 0]);
        if (at[0] < q[0] || at[0] > q[1] || -at[1] < q[2] || -at[1] > q[3]) return; /* the opening is in the soffit, below */
        const [w, h] = f.size_m, c = toWorld(F, [f.position_m[0], -f.position_m[1], 0]);
        slab.openings.push({ id: `void-${f.id}`, name: 'Stair opening', frame: { o: [c[0], c[1], z0 - z1], a: F.a }, items: [up(box(-w / 2, w / 2, -h / 2, h / 2), 0, z1 - z0, null)] });
        slab.plan.push({ layer: 'A-STRS', world: box(-w / 2, w / 2, -h / 2, h / 2).map((p) => toWorld({ o: c, a: F.a }, p)), text: 'STAIR OPENING' });
      });
    });
    const guards = interior.fixtures.filter((f) => f.type === 'stair-void' && room[f.room].module === upM.id).flatMap((f) => f.guard || []);
    if (guards.length) add({ cls: 'IfcRailing', id: `${upM.id}-guard`, name: 'Guard around the stair opening', storey: upM.storey, frame: frameOf(upM), items: guards.flatMap(([a, b]) => rail([...flip(a), 0], [...flip(b), 0], GUARD)), attrs: { predefined: 'GUARDRAIL' }, material: 'guard (not designed)', plan: guards.map(([a, b]) => ({ layer: 'A-FLOR-RAIL', line: [flip(a), flip(b)] })) });
  });
  Energy.soffits(d).forEach((s, i) => { const soffit = add({ cls: 'IfcCovering', id: `soffit-${i + 1}`, name: 'Insulated soffit under the overhang', storey: s.module.storey, items: [up(box(s.x0, s.x1, -s.y1, -s.y0), s.z0, s.z1, s.module.cladding.colour)], layers: slabLayer('wood-fibre board', s.z1 - s.z0), uValue: u.floor, external: true, attrs: { predefined: 'INSULATION' } });
    /* a stair that rises through an overhang needs its opening here */
    interior.fixtures.filter((f) => f.type === 'stair-void' && room[f.room].module === s.module.id).forEach((f) => {
      const F = frameOf(s.module), [w, h] = f.size_m, c = toWorld(F, [f.position_m[0], -f.position_m[1], 0]);
      if (c[0] < s.x0 || c[0] > s.x1 || -c[1] < s.y0 || -c[1] > s.y1) return;
      soffit.openings.push({ id: `void-${f.id}`, name: 'Stair opening', frame: { o: [c[0], c[1], s.z0], a: F.a }, items: [up(box(-w / 2, w / 2, -h / 2, h / 2), 0, s.z1 - s.z0, null)] });
      soffit.plan.push({ layer: 'A-STRS', world: box(-w / 2, w / 2, -h / 2, h / 2).map((p) => toWorld({ o: c, a: F.a }, p)), text: 'STAIR OPENING' });
    });
  });

  /* Roofs */
  roofs.forEach((g, i) => {
    const pivot = g.pivot || [0, 0], a = -(g.rotation_deg || 0) * RAD, host = d.modules.find((m) => m.id === g.module) || d.modules[0];
    const f = { o: [pivot[0], -pivot[1], 0], a }, x0 = g.minX - pivot[0], x1 = g.maxX - pivot[0], y0 = -(g.maxY - pivot[1]), y1 = -(g.minY - pivot[1]);
    const id = `roof-${i + 1}`, st = host.storey, outline = box(x0, x1, y0, y1), plan = [{ layer: 'A-ROOF', poly: outline }];
    if (g.terrace) {
      const deck = (d.roof_form.terraces || []).includes(g.module);
      add({ cls: 'IfcSlab', id, name: deck ? 'Roof terrace' : 'Lower roof', storey: st, frame: f, items: [up(outline, g.top_m - g.lift, g.top_m, COLOUR.deck)], layers: slabLayer('foam board, drainage and deck', g.lift), uValue: u.roof, external: true, attrs: { predefined: 'ROOF' }, plan });
      return;
    }
    if (g.type === 'canopy') {
      add({ cls: 'IfcBuildingElementProxy', id: `${id}-frame`, name: 'Space for roof framing (not designed)', storey: st, frame: f, items: [up(box(x0 + 0.85, x1 - 0.85, y0 + 0.85, y1 - 0.85), g.base_m, g.base_m + 0.22, COLOUR.post)], attrs: { predefined: 'PROVISIONFORSPACE' } });
      add({ cls: 'IfcSlab', id, name: 'Canopy roof', storey: st, frame: f, items: [up(outline, g.base_m + 0.22, g.base_m + 0.4, roofColour)], external: true, material: 'roof deck and covering (not detailed)', attrs: { predefined: 'ROOF' }, plan });
      return;
    }
    if (g.type === 'flat') {
      add({ cls: 'IfcSlab', id, name: rg.green ? 'Planted flat roof' : 'Flat roof', storey: st, frame: f, items: [up(outline, g.base_m, g.base_m + 0.28, rg.green ? '#8fae6d' : roofColour)], external: true, material: rg.green ? 'planted roof build-up (not detailed)' : 'roof covering (not detailed)', attrs: { predefined: 'ROOF' }, plan });
      return;
    }
    const tan = Math.tan(g.pitch_deg * RAD), mid = (y0 + y1) / 2, b = g.base_m, half = g.depth / 2, T = 0.16, oh = g.overhang_m, w = 0.12;
    const h = g.type === 'gable' ? (y) => b + (half - Math.abs(y - mid)) * tan : g.type === 'butterfly' ? (y) => b + Math.abs(y - mid) * tan : (y) => b + (y - y0) * tan;
    const halves = g.type === 'gable' || g.type === 'butterfly' ? [[y0, mid], [mid, y1]] : [[y0, y1]];
    halves.forEach(([p, q], k) => add({ cls: 'IfcSlab', id: `${id}-${k + 1}`, name: halves.length > 1 ? `Roof slope, ${k ? 'north' : 'south'}` : 'Roof slope', storey: st, frame: f, items: [along([[p, h(p)], [q, h(q)], [q, h(q) + T], [p, h(p) + T]], x0, x1, roofColour)], external: true, material: 'roof deck and covering (framing not designed)', attrs: { predefined: 'ROOF' }, pitch: g.pitch_deg, plan: [{ layer: 'A-ROOF', poly: box(x0, x1, p, q) }] }));
    /* Upstand walls that close the space under the slope */
    const i0 = y0 + oh, i1 = y1 - oh, ends = [i0, ...(halves.length > 1 ? [mid] : []), i1];
    const shape = [[i0, b], [i1, b], ...ends.slice().reverse().map((y) => [y, h(y)])].filter((p, j, all) => !all.slice(0, j).some((r) => Math.abs(r[0] - p[0]) < 1e-6 && Math.abs(r[1] - p[1]) < 0.001));
    const shut = [along(shape, x0 + oh, x0 + oh + w, host.cladding.colour), along(shape, x1 - oh - w, x1 - oh, host.cladding.colour)];
    [[i0, i0 + w], [i1 - w, i1]].forEach(([p, q]) => shut.push(along([[p, b], [q, b], [q, h(q)], [p, h(p)]], x0 + oh + w, x1 - oh - w, host.cladding.colour)));
    add({ cls: 'IfcWall', id: `${id}-upstand`, name: 'Upstand walls under the roof', storey: st, frame: f, items: shut, external: true, material: 'upstand wall (not detailed)', attrs: { predefined: 'NOTDEFINED' } });
  });

  /* Glazed links and the support pier */
  const inSkin = (p) => d.modules.some((m) => { const e = Energy.skinOf(m), dx = p[0] - m.position_m[0], dy = p[1] - m.position_m[1], c = Math.cos((m.rotation_deg || 0) * RAD), s = Math.sin((m.rotation_deg || 0) * RAD); return Math.abs(dx * c + dy * s) < m.nominal.length_m / 2 + e && Math.abs(-dx * s + dy * c) < m.nominal.width_m / 2 + e; });
  const deckAt = (id, name, corners, z0, z1, extra = {}) => {
    const q = corners.map(flip);
    add({ cls: 'IfcSlab', id, name, items: [up(q, z0, z1, COLOUR.deck)], material: 'timber deck (not designed)', external: true, attrs: { predefined: 'FLOOR' }, plan: [{ layer: 'A-DECK', poly: q, text: extra.text }] });
    if (extra.posts === false) return;
    const c = q.reduce((t, p) => [t[0] + p[0] / q.length, t[1] + p[1] / q.length], [0, 0]);
    add({ cls: 'IfcColumn', id: `${id}-legs`, name: `${name}, legs (illustrative)`, items: q.map((p) => { const l = Math.hypot(c[0] - p[0], c[1] - p[1]), x = p[0] + (c[0] - p[0]) / l * 0.15, y = p[1] + (c[1] - p[1]) / l * 0.15; return up(box(x - 0.05, x + 0.05, y - 0.05, y + 0.05), 0, z0, COLOUR.steel); }), material: 'deck legs (not designed)', attrs: { predefined: 'NOTDEFINED' } });
  };
  const floorZ = d.foundation.clearance_m;
  d.connections.forEach((c) => {
    const corners = Model.connectionCorners(c), q = corners.map(flip), name = c.name || 'Link';
    if (c.enclosed) {
      const x0 = c.position_m[0] - c.length_m / 2, y0 = c.position_m[1] - c.width_m / 2, x1 = x0 + c.length_m, y1 = y0 + c.width_m, t = c.wall_m, H = (rg.segments ? c.top_m : rg.base_m) - floorZ;
      add({ cls: 'IfcSlab', id: `link-${c.id}-floor`, name: `${name}, insulated floor`, items: [up(q, floorZ - 0.22, floorZ, COLOUR.floor)], material: 'insulated floor (not detailed)', external: true, attrs: { predefined: 'FLOOR' } });
      add({ cls: 'IfcPile', id: `link-${c.id}-piles`, name: `${name}, piles (above ground only)`, items: [[x0 + 0.1, y0 + 0.1], [x1 - 0.1, y0 + 0.1], [x0 + 0.1, y1 - 0.5], [x1 - 0.1, y1 - 0.5]].map(([x, y]) => up(box(x - 0.06, x + 0.06, -y - 0.06, -y + 0.06), 0, floorZ - 0.22, COLOUR.steel)), attrs: { predefined: 'NOTDEFINED' }, material: 'steel pile (not designed)' });
      Model.hallWalls(c).forEach((w) => {
        const len = w.to - w.from, F = { north: [x0 + w.from, -(y0 + t), 0], south: [x0 + w.to, -(y1 - t), Math.PI], east: [x1 - t, -(y0 + w.from), -Math.PI / 2], west: [x0 + t, -(y0 + w.to), Math.PI / 2] }[w.face], back = w.face === 'south' || w.face === 'west';
        const wall = add({ cls: 'IfcWall', id: `link-${c.id}-wall-${w.face}`, name: `${name}, ${w.face} wall`, frame: { o: [F[0], F[1], floorZ], a: F[2] }, length: len, thickness: t, height: H, layers: [{ material: 'insulated timber-framed wall (not detailed)', thickness_mm: Math.round(t * 1000), role: 'wall' }], items: [up(box(0, len, 0, t), 0, H, '#9a7448')], external: true, attrs: { predefined: 'SOLIDWALL' }, plan: [{ wall: true }] });
        w.openings.forEach((o) => openingIn(wall, `${c.id}-${o.id}`, o.name, o.type, back ? w.to - o.position_m : o.position_m - w.from, o.width_m, o.height_m, o.sill_m, t));
      });
      (c.landings || []).forEach((l, i) => deckAt(`link-${c.id}-landing-${i + 1}`, `${name}, ${l.face} deck`, Model.landingCorners(c, l), floorZ - 0.16, floorZ - 0.02, { text: 'DECK' }));
      return;
    }
    if (!c.glazed) {
      const s = 0.12, cx = q.reduce((t, p) => t + p[0] / 4, 0), cy = q.reduce((t, p) => t + p[1] / 4, 0), hx = c.length_m / 2, hy = c.width_m / 2, a = -(c.rotation_deg || 0) * RAD;
      add({ cls: 'IfcBuildingElementProxy', id: `link-${c.id}`, name: `${name} (not engineered)`, frame: { o: [cx, cy, 0], a }, items: [up(box(-hx, hx, -hy, hy), 0, c.top_m - s, '#7c6248', [box(-hx + s, hx - s, -hy + s, hy - s)]), up(box(-hx, hx, -hy, hy), c.top_m - s, c.top_m, '#6d5a45')], external: true, attrs: { predefined: 'ELEMENT' }, plan: [{ layer: 'A-WALL', poly: box(-hx, hx, -hy, hy) }, { layer: 'A-WALL', poly: box(-hx + s, hx - s, -hy + s, hy - s), text: name }] });
      return;
    }
    const under = !rg.segments, head = under ? Math.min(3.3, rg.base_m) : 3.3;
    add({ cls: 'IfcSlab', id: `link-${c.id}-floor`, name: `${name}, floor`, items: [up(q, floorZ - 0.16, floorZ, COLOUR.deck)], material: 'floor of the glazed link (not detailed)', external: true, attrs: { predefined: 'FLOOR' } });
    add({ cls: 'IfcSpace', id: `room-link-${c.id}`, name, items: [up(q, floorZ, head, null)], area: Math.abs(area(q)), height: head - floorZ, plan: [{ room: name, at: [0, 1].map((k) => q.reduce((t, p) => t + p[k] / 4, 0)), area: Math.abs(area(q)), w: c.length_m, d: c.width_m }] });
    corners.forEach((p, i) => {
      const r = corners[(i + 1) % 4], len = Math.hypot(r[0] - p[0], r[1] - p[1]), dir = [(r[0] - p[0]) / len, (r[1] - p[1]) / len], N = 200, out1 = [dir[1], -dir[0]];
      const mid = corners.reduce((t, v) => [t[0] + v[0] / 4, t[1] + v[1] / 4], [0, 0]), sgn = (p[0] - mid[0]) * out1[0] + (p[1] - mid[1]) * out1[1] > 0 ? 1 : -1;
      let start = null; const runs = [];
      for (let k = 0; k <= N; k++) { const s = (k / N) * len, clear = !inSkin([p[0] + dir[0] * s + out1[0] * sgn * 0.03, p[1] + dir[1] * s + out1[1] * sgn * 0.03]); if (clear && start === null) start = s; if ((!clear || k === N) && start !== null) { if (s - start > 0.3) runs.push([start, s]); start = null; } }
      runs.forEach(([s0, s1], k) => {
        const a = flip([p[0] + dir[0] * s0, p[1] + dir[1] * s0]), b = flip([p[0] + dir[0] * s1, p[1] + dir[1] * s1]), w = s1 - s0, H = head - floorZ, t = 0.06, bays = Math.max(1, Math.round(w / 1.05));
        const face = Math.abs(out1[1]) > Math.abs(out1[0]) ? (out1[1] * sgn < 0 ? 'north' : 'south') : out1[0] * sgn > 0 ? 'east' : 'west';
        const items = [across(box(0, w, 0, H), -t / 2, t / 2, COLOUR.frame, Array.from({ length: bays }, (_, j) => box((j * w) / bays + t / 2, ((j + 1) * w) / bays - t / 2, t, H - t))), across(box(t / 2, w - t / 2, t, H - t), -0.015, 0.015, COLOUR.glass)];
        add({ cls: 'IfcCurtainWall', id: `link-${c.id}-glass-${i + 1}-${k + 1}`, name: `${name}, ${face} glazing`, frame: { o: [...a, floorZ], a: Math.atan2(b[1] - a[1], b[0] - a[0]) }, items, uValue: u.window, external: true, material: 'triple glazing in insulated frames', note: 'The brief has insulated sliding doors on the long sides. Their exact place is not set.', attrs: { predefined: 'NOTDEFINED' }, plan: [{ layer: 'A-GLAZ', poly: box(0, w, -t / 2, t / 2) }, { layer: 'A-GLAZ', line: [[0, 0], [w, 0]] }] });
      });
    });
    if (under) add({ cls: 'IfcSlab', id: `link-${c.id}-header`, name: `${name}, insulated ceiling zone`, items: [up(q, head, rg.base_m, d.modules[0].cladding.colour)], external: true, layers: slabLayer('wood-fibre board and roof framing (not detailed)', rg.base_m - head), attrs: { predefined: 'ROOF' } });
    else add({ cls: 'IfcSlab', id: `link-${c.id}-roof`, name: `${name}, glazed roof`, items: [up(q, head, head + 0.06, COLOUR.glass)], external: true, material: 'triple glazing in insulated frames', attrs: { predefined: 'ROOF' }, plan: [{ layer: 'A-ROOF', poly: q }] });
    (c.landings || []).forEach((l, i) => deckAt(`link-${c.id}-landing-${i + 1}`, `${name}, ${l.face} deck`, Model.landingCorners(c, l), floorZ - 0.16, floorZ - 0.02, { text: 'DECK' }));
  });

  /* Porches, decks and outside stairs */
  (d.roof_form.posts || []).forEach(([x, y], i) => { const s = box(x - 0.08, x + 0.08, -y - 0.08, -y + 0.08); add({ cls: 'IfcColumn', id: `roof-post-${i + 1}`, name: 'Post under the main roof', items: [up(s, 0, rg.base_m, COLOUR.post)], material: 'timber (not designed)', attrs: { predefined: 'COLUMN' }, plan: [{ layer: 'A-COLS', poly: s }] }); });
  d.porches.forEach((p) => {
    const m = Model.moduleById(d, p.module), corners = Model.porchCorners(m, p), z = Model.moduleBase(m), q = corners.map(flip);
    deckAt(`porch-${p.id}`, 'Porch deck', corners, z - 0.18, z - 0.02, { text: 'PORCH' });
    if (!p.roof) return;
    const outer = { south: [2, 3], north: [0, 1], east: [1, 2], west: [3, 0] }[p.face], c = [0, 1].map((k) => q.reduce((t, v) => t + v[k] / 4, 0));
    outer.forEach((k, i) => { const x = q[k][0] + (c[0] - q[k][0]) * 0.05, y = q[k][1] + (c[1] - q[k][1]) * 0.05, s = box(x - 0.07, x + 0.07, y - 0.07, y + 0.07); add({ cls: 'IfcColumn', id: `porch-${p.id}-post-${i + 1}`, name: 'Porch post', items: [up(s, z - 0.02, z + 2.5, COLOUR.post)], material: 'timber (not designed)', attrs: { predefined: 'COLUMN' }, plan: [{ layer: 'A-COLS', poly: s }] }); });
    add({ cls: 'IfcSlab', id: `porch-${p.id}-roof`, name: 'Porch roof', items: [up(q, z + 2.5, z + 2.62, roofColour)], external: true, material: 'roof deck and covering (not detailed)', attrs: { predefined: 'ROOF' }, plan: [{ layer: 'A-ROOF', poly: q }] });
  });
  d.decks.forEach((k) => { const p = Model.porchById(d, k.porch), m = p && Model.moduleById(d, p.module); if (m) deckAt(`deck-${k.id}`, 'Deck', Model.deckCorners(m, p, k), Model.moduleBase(m) - 0.18, Model.moduleBase(m) - 0.04, { text: 'DECK' }); });
  const landingAt = (z) => (z > 3 ? 1 : 0);
  Model.externalStairParts(d).forEach((s, i) => {
    const q = s.poly.map(flip);
    if (s.kind === 'landing') {
      deckAt(`outside-landing-${i + 1}`, 'Outside stair landing', s.poly, s.z[0] - 0.16, s.z[0], { text: 'LANDING' });
      out[out.length - 2].storey = landingAt(s.z[0]); out[out.length - 2].attrs = { predefined: 'LANDING' };
      return;
    }
    const a = [(q[0][0] + q[3][0]) / 2, (q[0][1] + q[3][1]) / 2], b = [(q[1][0] + q[2][0]) / 2, (q[1][1] + q[2][1]) / 2], len = Math.hypot(b[0] - a[0], b[1] - a[1]), w = Math.hypot(q[0][0] - q[3][0], q[0][1] - q[3][1]);
    const f = { o: [...a, s.z[0]], a: Math.atan2(b[1] - a[1], b[0] - a[0]) }, H = s.z[1] - s.z[0], nR = s.steps, going = len / nR, rise = H / nR;
    /* treads on two sloping strings, so the shape is open below */
    const items = Array.from({ length: nR }, (_, k) => up(box(k * going, (k + 1) * going + 0.02, -w / 2 + 0.05, w / 2 - 0.05), (k + 1) * rise - 0.04, (k + 1) * rise, COLOUR.deck));
    const dz = 0.14, string = [[0, 0], [0.22, 0], [len, H - 0.16], [len, H], [len - 0.02, H], [0, Math.min(rise + dz, H)]];
    items.push(across(string, -w / 2, -w / 2 + 0.05, COLOUR.post), across(string, w / 2 - 0.05, w / 2, COLOUR.post));
    add({ cls: 'IfcStairFlight', id: `outside-stair-${i + 1}`, name: 'Outside stair', frame: f, items, external: true, material: 'timber or steel (not designed)', note: s.stair.note, attrs: { predefined: 'STRAIGHT', risers: nR, riser: rise, tread: going }, plan: [{ layer: 'A-STRS', poly: box(0, len, -w / 2, w / 2), lines: Array.from({ length: nR - 1 }, (_, k) => [[(k + 1) * going, -w / 2], [(k + 1) * going, w / 2]]), arrow: [[0.1, 0], [len - 0.1, 0]], text: 'UP' }] });
    add({ cls: 'IfcRailing', id: `outside-stair-${i + 1}-rail`, name: 'Outside stair handrails', frame: f, items: [-1, 1].flatMap((k) => rail([0, k * (w / 2 - 0.025), rise], [len, k * (w / 2 - 0.025), H], HANDRAIL)), attrs: { predefined: 'HANDRAIL' }, material: 'handrail (not designed)' });
  });

  /* Guards on the roof terraces, open at the wall and at the stair landing */
  const topLandings = Model.externalStairParts(d).filter((s) => s.kind === 'landing' && s.z[0] > 3).map((s) => ({ x: s.poly.map((p) => p[0]), y: s.poly.map((p) => p[1]) }));
  roofs.filter((g) => g.terrace && (d.roof_form.terraces || []).includes(g.module)).forEach((g, i) => {
    const e = 0.05, x0 = g.minX + e, x1 = g.maxX - e, y0 = g.minY + e, y1 = g.maxY - e, upper = d.modules.find((m) => m.storey === 1), ue = extent(upper), lines = [];
    const edge = (a, b, out1) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), N = 200; let start = null;
      for (let k = 0; k <= N; k++) {
        const p = [a[0] + (b[0] - a[0]) * k / N, a[1] + (b[1] - a[1]) * k / N], r = [p[0] + out1[0] * 0.15, p[1] + out1[1] * 0.15];
        const open = [p, r].some((v) => v[0] > ue[0] && v[0] < ue[1] && v[1] > ue[2] && v[1] < ue[3]) || topLandings.some((l) => r[0] > Math.min(...l.x) && r[0] < Math.max(...l.x) && r[1] > Math.min(...l.y) && r[1] < Math.max(...l.y));
        if (!open && start === null) start = p; if ((open || k === N) && start) { if (Math.hypot(p[0] - start[0], p[1] - start[1]) > 0.1) lines.push([start, p]); start = null; }
      }
    };
    edge([x0, y0], [x1, y0], [0, -1]); edge([x1, y0], [x1, y1], [1, 0]); edge([x1, y1], [x0, y1], [0, 1]); edge([x0, y1], [x0, y0], [-1, 0]);
    add({ cls: 'IfcRailing', id: `terrace-guard-${i + 1}`, name: 'Terrace guard', storey: 1, items: lines.flatMap(([a, b]) => rail([...flip(a), g.top_m], [...flip(b), g.top_m], GUARD)), attrs: { predefined: 'GUARDRAIL' }, material: 'guard (not designed)', plan: [...lines.map(([a, b]) => ({ layer: 'A-FLOR-RAIL', line: [flip(a), flip(b)] })), { layer: 'A-DECK', poly: box(g.minX, g.maxX, -g.maxY, -g.minY), text: 'ROOF TERRACE' }] });
  });

  /* Battery cupboard and heat pump on the outside walls */
  Model.serviceBoxes(d).forEach((s) => {
    const q = s.corners.map(flip), battery = s.type === 'battery-cupboard', split = s.z0 + 1, plan = [{ layer: 'A-POWR', poly: q, text: battery ? 'BATTERY' : 'HEAT PUMP' }];
    if (!battery) { add({ cls: 'IfcUnitaryEquipment', id: s.id, name: 'Heat pump, outdoor unit', items: [up(q, s.z0, s.z1, '#d5dad7')], external: true, note: 'Generic size. Wall brackets and pipes are not designed.', attrs: { predefined: 'SPLITSYSTEM' }, plan }); return; }
    add({ cls: 'IfcElectricFlowStorageDevice', id: s.id, name: `${s.name}, ${s.battery_kwh} kWh`, items: [up(q, s.z0, s.inverter ? split : s.z1, '#2f6a86')], external: true, note: 'Insulated outside cupboard. Generic size. Legs, fire board and heating are not designed.', attrs: { predefined: 'BATTERY' }, plan });
    if (s.inverter) add({ cls: 'IfcTransformer', id: `${s.id}-inverter`, name: `Inverter and main switches, ${d.energy.battery.inverter_kw} kW`, items: [up(q, split, s.z1, '#244f64')], external: true, note: 'In the top of the battery cupboard. Generic size.', attrs: { predefined: 'INVERTER' } });
  });

  /* Solar panels */
  Energy.panelGeometry(d).arrays.forEach((a) => {
    const onRoof = a.surface_kind === 'roof';
    a.panels.forEach((p) => {
      const c = p.corners.map((v) => [v[0], -v[1], v[2] + 0.12]), sub = (v, w) => v.map((x, i) => x - w[i]), len = (v) => Math.hypot(...v), unit = (v) => v.map((x) => x / len(v));
      const x = sub(c[1], c[0]), y = sub(c[3], c[0]), X = unit(x), Y = unit(y), Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]];
      add({ cls: 'IfcSolarDevice', id: `solar-${p.id}`, name: `Solar panel, ${p.watts} W`, storey: onRoof ? Math.max(...d.modules.map((m) => m.storey)) : 0, items: [{ o: c[0].map((v, i) => v - Z[i] * 0.04), z: Z, x: X, profile: box(0, len(x), 0, len(y)), depth: 0.04, colour: COLOUR.solar }], attrs: { predefined: 'SOLARPANEL' }, plan: onRoof ? [] : [{ layer: 'A-SOLR', poly: c.map((v) => [v[0], v[1]]) }] });
    });
    if (a.surface_kind !== 'ground' && a.surface_kind !== 'canopy') return;
    const all = a.panels.flatMap((p) => p.corners.map((v) => [v[0], -v[1], v[2] + 0.06])), by = (f) => all.reduce((b, v) => (f(v) > f(b) ? v : b));
    const spots = [by((v) => v[0] + v[1]), by((v) => v[0] - v[1]), by((v) => -v[0] - v[1]), by((v) => -v[0] + v[1])];
    add({ cls: 'IfcColumn', id: `solar-${a.panels[0].array}-legs`, name: 'Solar frame legs (illustrative)', items: spots.map((v) => up(box(v[0] - 0.04, v[0] + 0.04, v[1] - 0.04, v[1] + 0.04), 0, v[2], COLOUR.steel)), material: 'steel (not designed)', attrs: { predefined: 'NOTDEFINED' } });
  });

  return { design: d, elements: out, storeys: d.levels.map((l) => ({ storey: l.storey, name: l.name, elevation: l.elevation_m })), stairRise: flights.length ? { fixed: flights.every((f) => f.steps), drawn: Math.max(...flights.map((f) => f.rise_m[1])), needed: Model.moduleBase(d.modules[1]) - Model.moduleBase(d.modules[0]) } : null };
}

/* Two rails and posts between two points; posts stay upright on a slope. */
function rail(a, b, h) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L / 1.2)), lift = (p, z) => [p[0], p[1], p[2] + z];
  const items = [bar(lift(a, h - 0.02), lift(b, h - 0.02), 0.04, COLOUR.rail), bar(lift(a, h / 2), lift(b, h / 2), 0.03, COLOUR.rail)];
  for (let i = 0; i <= k; i++) { const p = a.map((v, j) => v + (b[j] - v) * (i / k)); items.push(bar(p, lift(p, h - 0.04), 0.04, COLOUR.rail)); }
  return items;
}
