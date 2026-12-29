/*
 * The common lodge as the winter refuge: heat, power, beds and escape routes,
 * plus the steps for emptying the water pipes in the homes.
 *
 * Everything is worked out from data/lodge.json and the lodge model. These are
 * steady-state estimates, not a heating, fire or electrical design.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Energy = require('../../site/js/design-energy.js');

export const REFUGE = {
  person_w: 70, dark_days: 5, stove_clear_m: 1.2, aisle_m: 1.5, bedside_m: 1.5, floor_m2_person: 4.5,
  panel: { tilt_deg: 10, snow: 0.5, losses: 0.8, dark_kwh_kw: 0.4 },
  generator: { l_kwh: 0.45 }
};
const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);
const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* Heat lost for each degree of difference, W/K. Only outside walls, windows and doors count. */
export function lodgeHeatLoss(model) {
  const { spec, meta: M, bays } = model, r = spec.refuge, u = r.u_values, hall = bays.find((b) => b.id === 'hall'), boxes = bays.filter((b) => b.type === 'container');
  const outside = model.openings.filter((o) => (o.bay === 'hall' ? true : o.bay === 'north' ? o.face !== 'south' : o.face !== 'north')), size = (o) => (o.a1 - o.a0) * (o.z1 - o.z0);
  const glass = sum(outside.filter((o) => o.type !== 'door'), size), doors = sum(outside.filter((o) => o.type === 'door'), size);
  const low = M.contTop, tall = hall.ceiling;
  const walls = 2 * M.L * low + 2 * (sum(boxes, (b) => b.width) * low + hall.width * tall) + 2 * M.L * (tall - low) - glass - doors;
  const boxRoof = M.L * sum(boxes, (b) => b.width), hallRoof = M.L * hall.width, floor = boxRoof + hallRoof;
  const volume = sum(model.rooms, (q) => q.area_m2 * q.clear_height_m);
  const fabric = (walls * u.wall + boxRoof * u.container_roof + hallRoof * u.hall_roof + floor * u.floor + glass * u.glazing + doors * u.door) * (1 + r.bridge);
  const air = 0.33 * volume * r.ach50 / 20 + r.people * r.ventilation_l_s_person * 1.2 * (1 - r.hrv);
  return { w_k: fabric + air, glass_m2: glass, wall_m2: walls, volume_m3: volume };
}

export function refugePlan(model) {
  const { spec } = model, r = spec.refuge, R = REFUGE, loss = lodgeHeatLoss(model), hall = model.rooms.find((x) => x.id === 'hall');
  const need = (loss.w_k * (r.indoor_c - r.outdoor_c) - r.people * R.person_w) / 1000;
  const kg = (kw) => kw * 24 / (r.stove.wood_kwh_kg * r.stove.efficiency);
  const load = sum(r.loads, (l) => l.kwh_day), usable = r.battery.nominal_kwh * r.battery.usable * r.battery.discharge, kwp = model.meta.pv.kwp;
  const january = Energy.monthlyIrradiance(45.4, R.panel.tilt_deg, 180, 0).kwh_m2_day * kwp * R.panel.snow * R.panel.losses, dark = kwp * R.panel.dark_kwh_kw * R.panel.snow;
  const rack = spec.fixtures.find((f) => f.id === 'b-wood').size, held = rack[0] * rack[1] * rack[2] * r.stove.rack_kg_m3;
  const short = Math.max(0, R.dark_days * (load - dark) - usable);
  return {
    people: r.people, w_k: loss.w_k, need_kw: need, stove_kw: r.stove.heat_kw, wood_day: kg(need), wood_snap: kg(need) * R.dark_days, rack_kg: held, rack_days: held / kg(need),
    load, usable, kwp, january, dark, hours_alone: usable / load * 24, short_kwh: short, fuel_l: short * R.generator.l_kwh, m2_person: hall.area_m2 / r.people, loads: r.loads
  };
}

/* The hall set up for sleeping, in metres on the lodge plan. */
export function nightLayout(model) {
  const r = model.spec.refuge, hall = model.rooms.find((x) => x.id === 'hall'), box = (f) => { const p = model.prims.find((q) => q.fixture === f); return [p.min[0], p.max[0], p.min[1], p.max[1]]; };
  const beds = r.beds.map((b) => ({ id: b.id, step_free: !!b.step_free, at: [b.x_m, b.x_m + r.bed_m[0], b.y_m, b.y_m + r.bed_m[1]] }));
  const doors = model.openings.filter((o) => o.type !== 'window' && !(o.id === 'N5' || o.id === 'S7')).map((o) => {
    if (o.bay === 'hall') return { id: o.id, face: o.face, at: [o.a0, o.a1], exit: true };
    return { id: o.id, face: o.bay, at: [o.a0, o.a1], exit: false };
  });
  return { hall: [hall.xs, hall.xe, hall.ys, hall.ye], beds, doors, stove: box('h-stove'), pad: box('h-hearth'), exits: doors.filter((d) => d.exit) };
}

export function nightSVG(model) {
  const N = nightLayout(model), k = 68, ox = 40, oy = 96, X = (x) => +(ox + (x - N.hall[0]) * k).toFixed(1), Y = (y) => +(oy + (y - N.hall[2]) * k).toFixed(1), n = (v) => +v.toFixed(1);
  const W = Math.ceil(X(N.hall[1]) + 40), H = Math.ceil(Y(N.hall[3]) + 92), R = REFUGE;
  const rect = (a, at) => `<rect x="${X(a[0])}" y="${Y(a[2])}" width="${n((a[1] - a[0]) * k)}" height="${n((a[3] - a[2]) * k)}" ${at}/>`;
  const label = (x, y, t, at = '') => `<text x="${n(x)}" y="${n(y)}" ${at}>${esc(t)}</text>`;
  const aisle = [Math.max(...N.beds.filter((b) => b.at[2] < 4).map((b) => b.at[3])), Math.min(...N.beds.filter((b) => b.at[2] > 4).map((b) => b.at[2]))], mid = Y((aisle[0] + aisle[1]) / 2);
  const rooms = Object.fromEntries(model.rooms.map((r) => [r.id, r.name])), names = { NS1: 'Kitchen', NS2: rooms.laundry, SN1: 'Workshop', SN2: 'Washroom', SN3: 'Universal washroom', SN4: rooms.boot };
  const o = [];
  o.push(rect(N.hall, 'fill="#f6efe1" stroke="#26352d" stroke-width="7"'));
  N.doors.forEach((d) => {
    const side = d.face === 'north' ? N.hall[2] : d.face === 'south' ? N.hall[3] : d.face === 'west' ? N.hall[0] : N.hall[1];
    const line = d.exit ? `M${X(side)} ${Y(d.at[0])}V${Y(d.at[1])}` : `M${X(d.at[0])} ${Y(side)}H${X(d.at[1])}`;
    o.push(`<path d="${line}" stroke="${d.exit ? '#1c7a4a' : '#f6efe1'}" stroke-width="9"/>`);
    if (!d.exit && names[d.id]) o.push(label(X((d.at[0] + d.at[1]) / 2), d.face === 'north' ? Y(side) - 12 : Y(side) + 24, names[d.id], 'font-size="15" text-anchor="middle"'));
  });
  const s = N.stove, c = R.stove_clear_m;
  o.push(`<rect x="${X(s[0] - c)}" y="${Y(N.hall[2])}" width="${n((s[1] - s[0] + 2 * c) * k)}" height="${n((s[3] - N.hall[2] + c) * k)}" fill="#fbe3d3" stroke="#a8431a" stroke-width="1.5" stroke-dasharray="7 5"/>`);
  o.push(rect(N.pad, 'fill="#c9dbe0" stroke="#26352d"'), rect(s, 'fill="#4a4f52" stroke="#1d2b25"'));
  o.push(label(X((s[0] + s[1]) / 2), Y(s[3]) - 14, 'Stove', 'font-size="15" font-weight="700" text-anchor="middle" fill="#fff"'), label(X((s[0] + s[1]) / 2), Y(s[3] + c) - 12, 'Keep this area clear', 'font-size="15" text-anchor="middle"'));
  N.beds.forEach((b) => {
    o.push(rect(b.at, `fill="${b.step_free ? '#bcd3ea' : '#dfe6d6'}" stroke="#26352d" stroke-width="1.5"`));
    o.push(label(X((b.at[0] + b.at[1]) / 2), Y((b.at[2] + b.at[3]) / 2) + 6, b.id, 'font-size="18" font-weight="700" text-anchor="middle"'));
  });
  const free = N.beds.filter((b) => b.step_free), gap = [Math.min(...free.map((b) => b.at[1])), Math.max(...free.map((b) => b.at[0]))];
  o.push(`<circle cx="${X((gap[0] + gap[1]) / 2)}" cy="${Y(free[0].at[2] + 1.2)}" r="${n(0.75 * k)}" fill="none" stroke="#1f5f8b" stroke-width="1.5" stroke-dasharray="5 4"/>`, label(X((gap[0] + gap[1]) / 2), Y(free[0].at[2] + 1.2) + 5, '1.5 m', 'font-size="15" text-anchor="middle"'));
  o.push(`<path d="M${X(N.hall[0]) + 20} ${mid}H${X(N.hall[1]) - 20}M${X(N.hall[0]) + 34} ${mid - 9}l-14 9l14 9M${X(N.hall[1]) - 34} ${mid - 9}l14 9l-14 9" fill="none" stroke="#1c7a4a" stroke-width="3" stroke-dasharray="none"/>`);
  o.push(label(X((N.hall[0] + N.hall[1]) / 2), mid - 12, `Clear way out to doors at both ends, ${(aisle[1] - aisle[0]).toFixed(1)} m wide`, 'font-size="16" font-weight="700" text-anchor="middle" fill="#14583a"'));
  o.push(label(ox, 34, 'The hall set up for the night', 'font-size="22" font-weight="700"'), label(ox, H - 20, 'North is up. Blue: beds with wheelchair space. Green: outside doors. Concept only. CC BY 4.0.', 'font-size="15"'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d" font-family="system-ui, sans-serif" fill="#1d2b25"><title id="t">The lodge hall set up for ${N.beds.length} people to sleep</title><desc id="d">Plan of the gathering hall with ${N.beds.length} numbered beds along the north and south walls, a wood stove in the middle of the north wall with ${c} m kept clear around it, and a clear way through the middle to outside doors at the west and east ends. Beds ${free.map((b) => b.id).join(' and ')} have 1.5 m of space beside them.</desc><rect width="${W}" height="${H}" fill="#fffdf7"/>${o.join('')}</svg>`;
}

/* Rooms with water in them, container by container, for the draining steps. */
export function waterPoints(concept) {
  const room = Object.fromEntries(concept.interior.rooms.map((r) => [r.id, r]));
  return concept.modules.map((m) => [...new Set(concept.interior.fixtures.filter((f) => room[f.room].module === m.id && room[f.room].type !== 'storage' && ['sink', 'shower', 'wc', 'counter'].includes(f.type)).map((f) => room[f.room].name.toLowerCase()))]).filter((x) => x.length);
}

export function refugeSection(p, size) {
  const n0 = (v) => Math.round(v).toLocaleString('en-CA'), ten = (v) => (Math.round(v / 10) * 10).toLocaleString('en-CA'), n1 = (v) => v.toFixed(1);
  return `<section id="refuge" aria-labelledby="refuge-title">
    <h2 id="refuge-title">Winter refuge</h2>
    <p>If the power fails in deep cold, the homes stay warm for only part of a day. All ${p.people} residents can then sleep in the lodge, which has heat that needs no electricity.</p>
    <figure class="model-page-figure"><img src="../models/lodge/refuge-night.svg" width="${size.width}" height="${size.height}" loading="lazy" alt="Plan of the lodge hall with 12 beds along the two long walls, a wood stove with clear space around it, and a clear way through the middle to doors at both ends." decoding="async">
    <figcaption>The hall set up for the night. Tables and sofas are moved aside.</figcaption></figure>
    <h3>Heat</h3>
    <p>At −25 °C the lodge needs about ${n1(p.need_kw)} kW to stay at 18 °C with everyone inside. The wood stove in the hall gives up to ${p.stove_kw} kW. It would burn about ${ten(p.wood_day)} kg of dry wood a day, or ${ten(p.wood_snap)} kg over five days. The rack in the boot room holds about ${ten(p.rack_kg)} kg, enough for about ${Math.floor(p.rack_days)} days. More wood needs a covered store outside, which is not drawn.</p>
    <p>The walls are now drawn with 300 mm of wood fibre and the container roofs with 400 mm, so the stove can be small. Without power, the stove is the only heat. Doors from the hall to the washrooms must stay open when they are not in use, to stop the pipes there freezing.</p>
    <h3>Power</h3>
    <p>The lodge keeps its own ${n1(p.kwp)} kW of solar panels, and now has 30 kWh of batteries in two cabinets. The refuge needs about ${n1(p.load)} kWh a day for:</p>
    <ul>${p.loads.map((l) => `<li>${esc(l.name.toLowerCase().replace(/^./, (c) => c.toUpperCase()))}: ${n1(l.kwh_day)} kWh</li>`).join('')}</ul>
    <p>The batteries alone last about ${n0(p.hours_alone / 24 * 10) / 10} days. The panels add about ${n0(p.january)} kWh on an average January day, and very little in a storm. Five dark days would leave the lodge about ${ten(p.short_kwh)} kWh short. A portable generator could cover that with about ${n0(p.fuel_l)} L of fuel. It needs an outside socket, and must never run indoors or near a window or door.</p>
    <p>The battery room has no door to the hall, so the stove does not warm it. It needs a little electric heat of its own, which these figures leave out.</p>
    <h3>Safety and access</h3>
    <ul>
      <li><strong>Ways out.</strong> A clear aisle runs between outside doors at both ends. No bed blocks a door.</li>
      <li><strong>Wheelchair users.</strong> Beds 4 and 5 have 1.5 m of space beside them. They need firm beds at transfer height, not low folding cots. The universal washroom opens off the hall.</li>
      <li><strong>Stove.</strong> Beds and furniture stay ${REFUGE.stove_clear_m} m away. The stove needs a guard, a fireproof wall panel and its own outside air. The chimney rises 1 m above the roof, clear of the solar panels.</li>
      <li><strong>Carbon monoxide.</strong> Alarms are needed by the beds and on battery power. <a href="https://www.ontario.ca/cosafety">Ontario's carbon monoxide rules</a> changed in 2026.</li>
      <li><strong>Smoke and lungs.</strong> Wood smoke can harm people with asthma or heart disease. If someone cannot be near a stove, plan another warm place with them in advance.</li>
      <li><strong>Lifting.</strong> Carrying wood and feeding the stove should be shared, so nobody depends on doing it alone.</li>
    </ul>
    <p class="notice"><strong>Not approved for sleeping.</strong> Letting people sleep in a gathering hall can change its fire and building code rules. The fire department, an architect and a certified wood-stove installer must review this first.</p>
  </section>
`;
}
