// Winter heating plan: insulation first, then a power supply sized for the whole hamlet.
// The homes are drawn with the better insulation; each keeps its first version only for comparison. Code: MIT. Content: CC BY-SA 4.0.
import { createRequire } from 'node:module';
import { designShellNav } from './design-nav.mjs';
const require = createRequire(import.meta.url);
const Thermal = require('../../site/js/design-thermal.js');
const Energy = require('../../site/js/design-energy.js');

/* Every figure here is an assumption or a cited value, not a specification. */
export const WINTER = {
  board: { wood_fibre_w_mk: 0.04, foam_w_mk: 0.022 },
  panel: { kw: 0.45, area_m2: 1.997, slope_m: 2, width_m: 1, tilt_deg: 60, shade: 0.1 },
  battery: { usable: 0.8, discharge: 0.96, cold: 0.9 }, dark_days: 5, dark_panel_kwh: 0.15,
  pellet: { kwh_kg: 4.6, efficiency: 0.85, electric_w: 60, bag_kg: 18, months: [0, 1, 10, 11] },
  pipe: { w_m_at_60k: 8.7, water_c: 50, ground_c: 5, heating_days: 200 },
  /* Pellet bags are heavy, so the wheelchair-accessible home stays on its heat pump all year. */
  no_pellets: ['hamlet-accessible-garden-home']
};
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);

/* Shortest set of straight pipe runs that joins every building. Real trenches would be longer. */
export function pipeRun(buildings) {
  const joined = [buildings[0]], left = buildings.slice(1); let total = 0;
  while (left.length) {
    let best = null;
    joined.forEach((a) => left.forEach((b, i) => { const d = Math.hypot(a.x_m - b.x_m, a.y_m - b.y_m); if (!best || d < best.d) best = { d, i }; }));
    total += best.d; joined.push(left.splice(best.i, 1)[0]);
  }
  return total;
}

/* What the six homes share, read from the model so the page cannot drift from the drawings. */
function drawnEnvelope(concepts) {
  const c = concepts[0], stacked = concepts.find((x) => x.levels.length > 1), t = c.energy.thermal, low = c.modules[0].insulation;
  return {
    u: t.u_values, ach50: t.airtightness_ach50, hrv: t.ventilation.hrv_efficiency, bridge: t.thermal_bridge_allowance,
    wall_mm: c.envelope.layers.find((l) => l.role === 'insulation').thickness_mm, roof_mm: low.roof_mm, floor_mm: low.floor_mm, lower_roof_mm: stacked.modules[0].insulation.lower_roof_mm,
    skin_mm: Math.round(Energy.skinOf(c.modules[0]) * 1000), was_skin_mm: 205, clearance_m: c.foundation.clearance_m, gap_mm: Math.round(c.foundation.clearance_m * 1000 - low.floor_mm),
    transport_m: c.modules[0].nominal.width_m + 2 * Energy.skinOf(c.modules[0])
  };
}

export function winterPlan(concepts, buildings) {
  const W = WINTER, homes = concepts.map((c) => {
    const measure = (d) => {
      const m = Thermal.monthly(d), hp = Thermal.heatPumpMonthly(d);
      return { load_kw: m.design_heat_load_w / 1000, annual_kwh: m.annual_heating_kwh, heat_day: m.months.map((x) => x.heating_kwh_day), electric_day: hp.months.map((x) => x.heating_electric_kwh_day) };
    };
    const s = Energy.summary(c), gen = Energy.monthlyGeneration(c).months, use = s.consumption;
    const cold = Thermal.heatPumpPerformance(c, -30);
    return {
      id: c.id, before: measure(Thermal.firstVersion(c)), after: measure(c), pump_kw: cold.capacity_kw, cold_factor: cold.capacity_factor,
      battery_kwh: s.battery.usable_kwh, panels: s.panels, days: gen.map((g) => g.days), gen_day: gen.map((g) => g.kwh / g.days),
      house_day: gen.map((g) => ({ summer: use.summer_daily_kwh, winter: use.winter_full_time_daily_kwh }[g.season] ?? use.shoulder_daily_kwh)),
      loss: gen.map((g) => g.loss_factor), snow: gen.map((g) => g.snow_availability)
    };
  });
  const months = homes[0].days.map((_, i) => i);
  const perPanel = months.map((i) => Energy.monthlyIrradiance(45.4, W.panel.tilt_deg, 180, i).kwh_m2_day * W.panel.kw * (1 - W.panel.shade) * homes[0].snow[i] * homes[0].loss[i]);
  const generated = months.map((i) => sum(homes, (h) => h.gen_day[i]));
  const onPellets = (h, i) => !W.no_pellets.includes(h.id) && W.pellet.months.includes(i);
  const supply = (load) => {
    const short = months.map((i) => Math.max(0, load(i) - generated[i]));
    const panels = Math.ceil(Math.max(...months.map((i) => short[i] / perPanel[i])));
    const existing = sum(homes, (h) => h.panels), usable = sum(homes, (h) => h.battery_kwh);
    const dark = Math.max(0, W.dark_days * (load(0) - W.dark_panel_kwh * (existing + panels)) - usable);
    const pitch = W.panel.slope_m * Math.cos(W.panel.tilt_deg * Math.PI / 180) + W.panel.slope_m * Math.sin(W.panel.tilt_deg * Math.PI / 180) / Math.tan((90 - 45.4 - 23.4) * Math.PI / 180);
    return { january_day: load(0), short_day: short, short_year: sum(months, (i) => short[i] * homes[0].days[i]), panels, panel_m2: panels * W.panel.area_m2, ground_m2: panels * W.panel.width_m * pitch, battery_kwh: dark / (W.battery.usable * W.battery.discharge * W.battery.cold) };
  };
  const all = (key) => (i) => sum(homes, (h) => h.house_day[i] + h[key].electric_day[i]);
  const mixed = (i) => sum(homes, (h) => h.house_day[i] + (onPellets(h, i) ? W.pellet.electric_w * 24 / 1000 : h.after.electric_day[i]));
  const pelletHeat = sum(homes, (h) => sum(months.filter((i) => onPellets(h, i)), (i) => h.after.heat_day[i] * h.days[i]));
  const run = pipeRun(buildings), wm = W.pipe.w_m_at_60k * (W.pipe.water_c - W.pipe.ground_c) / 60;
  const need = sum(homes, (h) => h.after.annual_kwh), pellets = pelletHeat / (W.pellet.kwh_kg * W.pellet.efficiency), burners = homes.length - W.no_pellets.length;
  return {
    homes, need, need_before: sum(homes, (h) => h.before.annual_kwh),
    load: sum(homes, (h) => h.after.load_kw), load_before: sum(homes, (h) => h.before.load_kw),
    generated_january: generated[0], today: supply(all('before')), insulated: supply(all('after')), mixed: supply(mixed),
    pellets: { kg: pellets, kg_home: pellets / burners, bags_home: Math.ceil(pellets / burners / W.pellet.bag_kg) },
    pipe: { run_m: run, loss_kwh: run * wm * 24 * W.pipe.heating_days / 1000 },
    drawn: drawnEnvelope(concepts)
  };
}

const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n1 = (v) => v.toFixed(1);
const ten = (v) => (Math.round(v / 10) * 10).toLocaleString('en-CA');
const hundred = (v) => (Math.round(v / 100) * 100).toLocaleString('en-CA');

export function winterPlanPage(p, names) {
  const pct = (a, b) => Math.round((1 - b / a) * 100), W = WINTER, D = p.drawn;
  const covered = p.homes.filter((h) => h.pump_kw >= h.after.load_kw).length;
  const table = (label, caption, head, rows) => `<div class="table-wrap" tabindex="0" role="region" aria-label="${label}"><table>
      <caption>${caption}</caption>
      <thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr><th scope="row">${r[0]}</th>${r.slice(1).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('\n')}</tbody>
    </table></div>`;
  return `<!doctype html>
<html lang="en-CA">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="How the six Containers Hamlet homes could stay warm in deep winter: better insulation first, then a shared power supply sized for what is left.">
  <title>Winter heating plan · Containers Hamlet Design Lab</title>
  <link rel="stylesheet" href="../../style.css">
  <link rel="stylesheet" href="../style.css">
  <link rel="icon" href="../../assets/favicon.svg" type="image/svg+xml">
</head>
<body class="lab-page">
<a class="skip" href="#main">Skip to content</a>
${designShellNav(2, 'winter-heat')}
<main id="main" class="lab-main">
  <p class="eyebrow">Heating the six homes</p>
  <h1>Winter heating plan</h1>
  <p class="lede">Insulate first. The homes are now drawn with thicker insulation, which cuts the heat they need in a year by about ${pct(p.need_before, p.need)}%. The next step is to choose between a grid connection and pellet heaters for the darkest months. Solar panels alone are a poor fit.</p>
  <p class="notice"><strong>A proposal, not a design.</strong> The drawings show the thicker walls, roofs and floors, but nobody has engineered them. These are estimates from average weather. A mechanical and an electrical designer need to check them.</p>

  <section aria-labelledby="insulate-title">
    <h2 id="insulate-title">Step 1: better insulation</h2>
    <p>As first drawn, the six homes together needed about ${n1(p.load_before)} kW of heat at −30 °C. As drawn now, they need about ${n1(p.load)} kW.</p>
    ${table('Heat needed by each home', 'Heat needed as first drawn and as drawn now', ['Home', 'At −30 °C, first', 'At −30 °C, now', 'Heat pump gives at −30 °C', 'Pump size needed (rated)', 'Heat in a year, first', 'Heat in a year, now'],
    p.homes.map((h) => [esc(names[h.id]), n1(h.before.load_kw) + ' kW', n1(h.after.load_kw) + ' kW', n1(h.pump_kw) + ' kW', n1(h.after.load_kw / h.cold_factor) + ' kW', hundred(h.before.annual_kwh) + ' kWh', hundred(h.after.annual_kwh) + ' kWh']))}
    <p>The heat pump modelled is big enough at −30 °C in ${covered} of the 6 homes. The others need a larger one, or a second heater.</p>
    <h3>What changed in the drawings</h3>
    <ul>
      <li><strong>Walls:</strong> ${D.wall_mm} mm of wood-fibre board outside the steel. The finished wall now reaches ${D.skin_mm} mm past the steel, up from ${D.was_skin_mm} mm.</li>
      <li><strong>Roofs:</strong> ${D.roof_mm} mm of wood fibre, so the homes are about half a metre taller.</li>
      <li><strong>Lower roofs and terraces:</strong> ${D.lower_roof_mm} mm in all, using thinner foam board. The two roof terraces are now almost level with the upper floor, which removes a step.</li>
      <li><strong>Windows and doors:</strong> triple glazing and insulated doors, set in deep reveals.</li>
      <li><strong>Air leaks:</strong> ${D.ach50} air changes an hour at 50 Pa, which a blower-door test must prove.</li>
    </ul>
    <p>The rooms are the same size, because the insulation goes outside. Porches, outside stairs and roof edges moved out to fit. Cedar, Pine and Moss also moved less than a metre on the site, to stay clear of a stream, a path and a rock outcrop.</p>
    <h3>Does the floor fit?</h3>
    <p>Yes, with a trade-off. The floor stays ${D.clearance_m} m above the ground, so ramps do not get longer. That works only with ${D.floor_mm} mm of foam board, which leaves about ${D.gap_mm} mm of open space below. The same warmth in wood fibre would need about 390 mm and leave about 210 mm, too little to check for damp or leaks. Raising the homes to fit it would add several metres to each ramp.</p>
    <p>Foam board is made from oil and usually has a higher carbon cost to make than wood fibre. It is used only where space is tight.</p>
    <p>This project's own check asks for 450 mm of space under a home, so ${D.gap_mm} mm still needs a designer's review.</p>
    <h3>Getting them here</h3>
    <p>A finished wall makes each container about ${n1(D.transport_m)} m wide. That likely needs an oversize-load permit. The other choice is to fit the insulation on site.</p>
  </section>

  <section aria-labelledby="power-title">
    <h2 id="power-title">Step 2: power for the hamlet</h2>
    <p>On an average January day the six insulated homes would use about ${ten(p.insulated.january_day)} kWh, counting heat pumps and everyday use. Their own panels make about ${ten(p.generated_january)} kWh.</p>
    ${table('Ways to supply the hamlet in winter', `Extra supply for all six homes. Battery size covers ${W.dark_days} dark days.`, ['Option', 'Extra panels', 'Open ground for them', 'Extra battery', 'Bought in each year'], [
      ['Solar only, homes as first drawn', ten(p.today.panels), ten(p.today.ground_m2) + ' m²', ten(p.today.battery_kwh) + ' kWh', 'Nothing'],
      ['Solar only, homes as drawn now', ten(p.insulated.panels), ten(p.insulated.ground_m2) + ' m²', ten(p.insulated.battery_kwh) + ' kWh', 'Nothing'],
      ['Pellet heaters November to February, heat pumps the rest of the year', ten(p.mixed.panels), ten(p.mixed.ground_m2) + ' m²', ten(p.mixed.battery_kwh) + ' kWh', `About ${n1(p.pellets.kg / 1000)} tonnes of pellets`],
      ['Grid connection, heat pumps all year', 'None', 'None', 'None for heating', `About ${hundred(p.insulated.short_year)} kWh of electricity`]
    ])}
    <ul>
      <li><strong>Solar only</strong> needs a large open area in a wooded hamlet, and most of those panels would have nothing to do in summer.</li>
      <li><strong>Pellet heaters</strong> work off-grid. Each home would burn about ${ten(p.pellets.kg_home)} kg a winter, or ${p.pellets.bags_home} bags of ${W.pellet.bag_kg} kg. The bags are a barrier for many people, so Fern keeps its heat pump all year. Pellet heaters also make some smoke, and need a flue, their own outside air supply and a little electricity.</li>
      <li><strong>The grid</strong> is the simplest and needs no lifting. It fails in an ice storm, so the lodge would still need its own heat and power as a refuge. Nobody has asked the utility whether a line is possible or what it would cost.</li>
    </ul>
    <h3>Why not one shared boiler?</h3>
    <p>The homes are too far apart. Joining the lodge and six homes takes at least ${ten(p.pipe.run_m)} m of buried pipe. Even very well insulated pipe would lose about ${hundred(p.pipe.loss_kwh)} kWh of heat a year. The insulated homes only need about ${hundred(p.need)} kWh.</p>
  </section>

  <section aria-labelledby="advice-title">
    <h2 id="advice-title">Recommendation</h2>
    <ol>
      <li>Keep the better insulation now drawn. It makes every option smaller.</li>
      <li>Ask the electricity utility for a price to connect the hamlet.</li>
      <li>If that is affordable, use heat pumps all year and keep a heated refuge in the lodge.</li>
      <li>If not, use pellet heaters in the darkest months, with a small shared solar array.</li>
    </ol>
  </section>

  <section aria-labelledby="limits-title">
    <h2 id="limits-title">What these numbers leave out</h2>
    <ul>
      <li>Hot water, the lodge's own heating, and all costs.</li>
      <li>Cold snaps. Power is sized on average months, and a −30 °C week would use much more.</li>
      <li>Wasted sunshine. The yearly figures count all winter sun through the windows as useful heat, so the real saving may be smaller.</li>
      <li>Part-time use. Every home is counted as lived in all winter, although Cedar is meant for shorter winter visits.</li>
      <li>A place for the panels, battery, pellet heaters or flues. None has been chosen.</li>
    </ul>
    <details><summary>Assumptions and sources</summary>
      <ul>
        <li>U-values now drawn, in W/m²K: wall ${D.u.wall}, roof ${D.u.roof.toFixed(2)}, floor ${D.u.floor.toFixed(2)}, window ${D.u.window}, door ${D.u.door}. Air leakage ${D.ach50} air changes an hour at 50 Pa. Ventilator recovers ${D.hrv * 100}% of heat. Heat lost through joints adds ${D.bridge * 100}%.</li>
        <li>Board thickness assumes ${W.board.wood_fibre_w_mk} W/mK for wood fibre and ${W.board.foam_w_mk} W/mK for foil-faced foam board. Real products vary, and foam insulates less well when cold.</li>
        <li>The Ottawa building is <a href="https://database.passivehouse.com/en/persons/buildingdocumentation/documentation/download/295/">Karen's Place</a>: wall 0.106, window 0.8, 0.3 air changes. It is an apartment building, so it is easier to keep warm than a long, narrow home.</li>
        <li>Extra panels are 450 W, on the ground, facing south at ${W.panel.tilt_deg}°, with ${W.panel.shade * 100}% shade. Rows are spaced so they do not shade each other at noon in December.</li>
        <li>Pellets hold ${W.pellet.kwh_kg} kWh/kg, the lower limit in <a href="https://publications.gc.ca/collections/collection_2016/rncan-nrcan/M153-1-4-eng.pdf">Natural Resources Canada's pellet guide</a>. Heaters are assumed ${W.pellet.efficiency * 100}% efficient and to use ${W.pellet.electric_w} W.</li>
        <li>Pipe loss is ${W.pipe.w_m_at_60k} W/m at a 60 °C difference, from <a href="https://brandportal.uponor.com/m/6e3a97d3e7aae8f6/original/PI-Ecoflex-VIP-Thermo-Twin-MLCP-EN-1143462-v3.pdf">one maker's data sheet</a>, scaled to ${W.pipe.water_c} °C water in ${W.pipe.ground_c} °C ground for ${W.pipe.heating_days} days.</li>
        <li>Everything else comes from the <a href="../heat-pumps/">heat-pump study</a>.</li>
      </ul>
    </details>
  </section>
</main>
</body>
</html>`;
}
