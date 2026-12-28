/*
 * The bridge between a Design Lab home and the community map: one footprint,
 * one floor area and one set of doors for the map, view diagrams, siting checks,
 * cards and home pages. Metres; x east, y south before the site rotation.
 * Code: MIT.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Model = require('../../site/js/design-model.js');
const Schema = require('../../site/js/design-schema.js');
const Energy = require('../../site/js/design-energy.js');

const LINING = 0.07; /* interior lining on each side, as in the Design Lab interiors */

export function homeSiteModel(concept) {
  const d = Schema.canonicalize(concept);
  const parts = d.modules.slice().sort((a, b) => a.storey - b.storey)
    .flatMap((m) => [Energy.skinCorners(m), Energy.skinStripCorners(m)].filter(Boolean).map((poly) => ({ kind: 'building', storey: m.storey, name: m.id, poly })));
  d.connections.forEach((c) => {
    parts.push({ kind: 'building', storey: 0, link: true, name: c.name || c.id, poly: Model.connectionCorners(c) });
    (c.landings || []).forEach((l) => parts.push({ kind: 'porch', name: 'Deck', poly: Model.landingCorners(c, l) }));
  });
  d.porches.forEach((p) => parts.push({ kind: 'porch', name: p.id, poly: Model.porchCorners(Model.moduleById(d, p.module), p) }));
  d.decks.forEach((k) => { const p = Model.porchById(d, k.porch), m = p && Model.moduleById(d, p.module); if (m) parts.push({ kind: 'porch', name: k.id, poly: Model.deckCorners(m, p, k) }); });
  Model.externalStairParts(d).forEach((s) => parts.push({ kind: 'porch', name: s.stair.name, poly: s.poly }));
  const extent = (list) => {
    const xs = list.flatMap((p) => p.poly.map((q) => q[0])), ys = list.flatMap((p) => p.poly.map((q) => q[1]));
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  };
  const doors = [];
  d.connections.filter((c) => c.glazed).forEach((c) => (c.landings || []).forEach((l) => {
    const q = Model.landingCorners(c, l), edge = l.face === 'north' ? [q[2], q[3]] : [q[0], q[1]];
    doors.push({ id: `${c.id}-${l.face}`, name: c.name, face: l.face, arrival: l.face === 'north', at: [(edge[0][0] + edge[1][0]) / 2, (edge[0][1] + edge[1][1]) / 2] });
  }));
  d.connections.forEach((c) => Model.hallWalls(c).forEach((w) => w.openings.filter((o) => o.type === 'door').forEach((o) => {
    const q = w.strip(o.position_m, o.position_m), at = { north: q[0], east: q[1], south: q[2], west: q[0] }[w.face];
    doors.push({ id: o.id, name: o.name, face: w.face, arrival: /entry/i.test(o.name), at });
  })));
  d.modules.filter((m) => m.storey === 0).forEach((m) => m.openings.filter((o) => o.type === 'door' || o.type === 'sliding-door').forEach((o) => {
    const [a, b] = Model.openingSegment(m, o);
    doors.push({ id: o.id, name: o.name, face: o.face, arrival: /entry/i.test(o.name), at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] });
  }));
  const area = d.modules.reduce((t, m) => t + (m.nominal.length_m - 2 * LINING) * (m.nominal.width_m - 2 * LINING), 0)
    + d.connections.filter((c) => c.glazed || c.enclosed).reduce((t, c) => t + c.length_m * c.width_m, 0);
  return {
    home: true,
    concept: d,
    spec: { id: d.id, name: d.name },
    porches: [],
    parts,
    doors,
    meta: { overall: extent(parts.filter((p) => p.kind === 'building')), clear_floor_area_m2: Math.round(area * 10) / 10, footprint_m2: Model.metrics(d).outerFootprint_m2 },
  };
}

/* Place a home on the site; the middle of the building sits on the site point. */
export function placeHome(model, b, principal) {
  const M = model.meta.overall, cx = (M.x0 + M.x1) / 2, cy = (M.y0 + M.y1) / 2;
  const a = ((b.rotation_deg || 0) * Math.PI) / 180;
  const to = ([x, y]) => [b.x_m + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), b.y_m + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
  const doors = model.doors.map((q) => ({ id: q.id, name: q.name, face: q.face, arrival: q.arrival, point: to(q.at) }));
  const arrivals = doors.filter((q) => q.arrival);
  return {
    parts: model.parts.map((p) => ({ ...p, poly: p.poly.map(to) })),
    rampFeet: (arrivals.length ? arrivals : doors.slice(0, 1)).map((q) => q.point),
    arrivalLabel: 'Arrival point',
    doors, centre: [b.x_m, b.y_m], to, principal,
  };
}
