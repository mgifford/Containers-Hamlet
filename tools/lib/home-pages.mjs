// Code: MIT. Page content: CC BY 4.0.
const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const useLabel = (use) => ({ permanent: 'Permanent home', seasonal: 'Seasonal home', 'community rental': 'Community rental home', shared: 'Shared community building' }[use] || use);
const targetName = (target) => !target ? 'the forest' : target.type === 'lake' ? 'Heron Lake' : target.type === 'wetland' ? 'the beaver meadow' : (target.id || 'the forest').replace(/-/g, ' ');
const approx = (v, d = 0) => '~' + (d === 0 ? Math.round(v) : Number(v).toFixed(d));
const heading = (id, label) => `<h2 id="${id}">${esc(label)} <a class="heading-link" href="#${id}" aria-label="Link to ${esc(label)}">#</a></h2>`;

function nav(prefix, current) {
  return `<header class="site-header">
  <a class="brand" href="${prefix}index.html">Containers Hamlet</a>
  <nav aria-label="Main">
    <a href="${prefix}community/">Community</a>
    <a href="${prefix}hamlet/">Map</a>
    <a href="${prefix}homes/"${current === 'homes' ? ' aria-current="page"' : ''}>Homes</a>
    <a href="${prefix}design-lab/">Design Lab</a>
    <a href="${prefix}living/">Living Here</a>
    <a href="${prefix}participate/">Participate</a>
  </nav>
</header>`;
}

function footer(prefix) {
  return `<footer class="site-footer"><p><a href="${prefix}index.html">Containers Hamlet</a> · <a href="${prefix}homes/">Homes</a> · <a href="${prefix}index.html#downloads">Downloads</a> · CC BY 4.0 content · MIT software</p></footer>`;
}

export const ARRANGEMENT_COST = 'More interesting shapes are not free. Compared with one plain box of the same floor area, an offset, crossed, angled or courtyard plan has more outside wall and roof to insulate, more joints to keep dry and more steel to reinforce where the containers no longer sit corner on corner. Every stacked home here needs a structural engineer before anything else. A single container or a compact timber building may use less material for the same space.';

/* One card for the landing page and the homes index: the building first, then what makes it different. */
function homeCard(h, m, root, level, eager) {
  const a = h.analysis;
  const href = `${root}homes/${esc(m.slug)}/`;
  const pic = m.pictures ? { src: `assets/homes/${h.id}/front.svg`, ...m.pictures[0] } : { src: 'models/lodge/axonometric.svg', ...m.picture };
  const floors = m.levels ? ` · ${m.levels === 1 ? 'one level' : 'two storeys'}` : '';
  return `<article class="home-index-card" id="home-${esc(h.id)}">
      <img class="home-card-image" src="${root}${pic.src}" width="${pic.width}" height="${pic.height}" alt="${esc(pic.alt)}"${eager ? '' : ' loading="lazy"'} decoding="async">
      <div class="home-card-body">
        <h${level}><a href="${href}">${esc(h.name)} <span>· ${esc(h.short_name || '')}</span></a></h${level}>
        <p class="home-card-kind">${esc(m.configuration)}</p>
        <p>${esc(h.arrangement_note || h.character || '')}</p>
        <p class="small">${esc(useLabel(h.use))}${floors} · ${approx(a.clear_floor_area_m2, 0)} m² inside · ${approx(a.footprint_m2, 0)} m² on the ground</p>
      </div>
    </article>`;
}

export function homesIndexPage(homes, meta) {
  const cards = homes.map((h, i) => homeCard(h, meta[h.id], '../', 2, i < 2)).join('\n');
  return `<!doctype html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="Six individual cabins and the common lodge at Containers Hamlet, each with a different container arrangement and its own page.">
<title>Homes · Containers Hamlet</title>
<link rel="stylesheet" href="../style.css">
<link rel="stylesheet" href="homes.css">
<link rel="icon" href="../assets/favicon.svg" type="image/svg+xml">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${nav('../', 'homes')}
<main id="main" tabindex="-1">
  <p class="eyebrow">The homes</p>
  <h1>Six ways to arrange containers, and one lodge</h1>
  <p class="lede">Each home uses two containers and leaves space between, beside, under or on top of them: a breezeway, a sheltered porch, a courtyard, a lookout, a roof terrace.</p>
  <p class="notice"><strong>Fictional concepts.</strong> Placements, views and checks are illustrative. No land rights, building permission or privacy guarantee is implied.</p>
  <div class="home-index-grid">${cards}</div>
  <h2>What these shapes cost</h2>
  <p>${ARRANGEMENT_COST}</p>
  <p><a class="action" href="../hamlet/">Open the hamlet map</a> <a class="action secondary" href="../design-lab/">Design Lab</a></p>
</main>
${footer('../')}
</body>
</html>`;
}

export function homePage(h, site, meta) {
  const a = h.analysis;
  const v = h.views || {};
  const main = v.main || {};
  const mainTarget = targetName(main.target);
  const checks = (a.checks || []).map((c) => `<li class="${c.ok ? 'ok' : 'fail'}">${esc(c.label)}</li>`).join('\n');
  const neighbours = (a.views && a.views.neighbours_in_view && a.views.neighbours_in_view.length)
    ? a.views.neighbours_in_view.map((n) => `${esc(n.name)} at ${approx(n.distance_m, 0)} m`).join('; ')
    : 'No other building inside the principal view cone.';
  const m = meta || { slug: h.id, configuration: 'Home concept' };
  const isLodge = h.id === 'lodge';
  const concept = isLodge ? 'lodge' : 'cabin';
  const conceptLabel = isLodge ? 'Lodge drawings' : 'One-container base module drawings';
  return `<!doctype html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${esc(h.name)} ${esc(h.short_name || '')} at Containers Hamlet: ${esc(h.arrangement_note || h.character)}">
<title>${esc(h.name)} · ${esc(h.short_name || '')} · Containers Hamlet</title>
<link rel="stylesheet" href="../../style.css">
<link rel="stylesheet" href="../homes.css">
<link rel="icon" href="../../assets/favicon.svg" type="image/svg+xml">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${nav('../../', 'home')}
<main id="main" class="home-page" tabindex="-1">
  <nav class="breadcrumb" aria-label="Breadcrumb"><a href="../../index.html">Containers Hamlet</a> / <a href="../">Homes</a> / ${esc(h.name)}</nav>
  <p class="eyebrow">${esc(useLabel(h.use))} · ${esc(m.configuration)}</p>
  <h1>${esc(h.name)} <span class="home-name">· ${esc(h.short_name || '')}</span></h1>
  <p class="lede">${esc(h.character || '')}</p>
  ${m.pictures ? homePicture(h, { ...m.pictures[0], label: `${m.configuration}. Concept drawing, not a photograph or a construction drawing.` }, 'eager') : `<figure class="home-picture"><img src="../../models/lodge/axonometric.svg" width="${m.picture.width}" height="${m.picture.height}" alt="${esc(m.picture.alt)}" decoding="async"><figcaption>${esc(m.configuration)}. Concept drawing.</figcaption></figure>`}
  <p class="home-map-link"><a class="action" href="../../hamlet/?building=${encodeURIComponent(h.id)}">See ${esc(h.name)} on the hamlet map</a>${h.id === 'a' ? ` <a class="action secondary" href="../Cedar-Accessible/">Accessible layout study</a>` : ''}</p>
  <p class="home-share">Share this home: <code>homes/${esc(m.slug)}/</code> · <a href="#orientation">orientation</a> · <a href="#main-view">main view</a> · <a href="#siting">siting</a></p>
  <nav class="on-page" aria-label="On this page">
    ${m.pictures ? '<a href="#arrangement">The arrangement</a>\n    <a href="#inside">Inside</a>\n    <a href="#heating">Heating</a>\n    <a href="#cad">CAD files</a>\n    ' : ''}<a href="#orientation">Orientation</a>
    <a href="#main-view">Main view</a>
    <a href="#nearby">Nearby homes</a>
    <a href="#path">Path and entry</a>
    <a href="#winter">Winter</a>
    <a href="#siting">Siting</a>
    <a href="#design-note">Design note</a>
  </nav>

  ${arrangementSections(h, m)}<div class="home-detail-grid">
    <figure class="view-diagram">
      <img src="../../assets/views/${esc(h.id)}.svg" width="280" height="280" alt="${esc(h.name)} view diagram: the view side faces ${Math.round(a.principal_azimuth_deg)} degrees toward ${esc(mainTarget)}, ${Math.round(a.views.main_distance_m)} metres away. North is up; the shaded wedge is illustrative." loading="lazy" decoding="async">
      <figcaption>View diagram for ${esc(h.name)}. North is up; the wedge is illustrative, not a sightline or privacy assessment.</figcaption>
    </figure>
    <dl class="facts">
      <div><dt>Use</dt><dd>${esc(useLabel(h.use))}</dd></div>
      <div><dt>Approximate size</dt><dd>${approx(a.clear_floor_area_m2, 0)} m² of floor inside · ${approx(a.footprint_m2, 0)} m² of ground covered</dd></div>
      <div><dt>Principal facade</dt><dd>${esc(a.principal_facade)} · ${approx(a.principal_azimuth_deg, 0)}°</dd></div>
      <div><dt>Placed</dt><dd>${esc(h.x_m)} m east, ${esc(h.y_m)} m south of the fictional map origin</dd></div>
      <div><dt>Shoreline</dt><dd>${approx(a.shoreline_m, 0)} m</dd></div>
      <div><dt>Wetland</dt><dd>${approx(a.wetland_m, 0)} m</dd></div>
    </dl>
  </div>

  <section aria-labelledby="orientation">
    ${heading('orientation', 'Orientation')}
    <p>${esc(h.orientation && h.orientation.reason ? h.orientation.reason : '')}</p>
  </section>

  <section aria-labelledby="main-view">
    ${heading('main-view', 'Main view')}
    <p>${esc(main.description || '')} Bearing ${approx(a.views.main_bearing_deg, 0)}°, ${approx(a.views.main_distance_m, 0)} m to ${esc(mainTarget)}. ${esc(a.views.canopy_description || '')}.</p>
    <p class="small">Through ${esc(main.through || 'mixed woodland')}.</p>
  </section>

  <section aria-labelledby="nearby">
    ${heading('nearby', 'Nearby homes')}
    <p>${esc(v.nearby || '')} In the view cone: ${neighbours}.</p>
  </section>

  <section aria-labelledby="path">
    ${heading('path', 'Path and entry')}
    <p>${esc(v.path || '')}</p>
  </section>

  <section aria-labelledby="winter">
    ${heading('winter', 'Winter')}
    <p>${esc(v.winter || '')}</p>
  </section>

  <section aria-labelledby="siting">
    ${heading('siting', 'Siting')}
    <p>${a.ok ? 'All illustrative checks pass.' : 'One or more illustrative checks fail.'} These are project assumptions, not legal setbacks or a permit.</p>
    <ul class="check-list">${checks}</ul>
  </section>

  <section aria-labelledby="design-note">
    ${heading('design-note', 'Design note')}
    <p>${esc(h.design_note || '')}</p>
  </section>

  <section aria-labelledby="drawings">
    ${heading('drawings', 'Drawings and next steps')}
    <p><a href="../../${concept === 'cabin' ? 'cabin-a' : 'lodge'}/">${esc(conceptLabel)}</a> · <a href="../../index.html?inside=${esc(h.id)}#inside">Look inside ${esc(h.name)}</a> · <a href="../../hamlet/">Show ${esc(h.name)} on the hamlet map</a> · <a href="../../design-lab/">Design Lab</a>${h.design_lab_home ? ` · <a href="../../design-lab/architecture/${esc(h.design_lab_home)}/">Full design: plans, sections and energy</a>` : ''}</p>
    <p class="small">This page is a brief, not a construction drawing. No photograph, stock image or proprietary design is reproduced.</p>
  </section>
</main>
${footer('../../')}
</body>
</html>`;
}

export function homeCards(homes, meta) {
  return `<div class="home-index-grid">${homes.map((h) => homeCard(h, meta[h.id], '', 3, false)).join('\n')}</div>`;
}

const homePicture = (h, p, loading) => `<figure class="home-picture"><img src="../../assets/homes/${esc(h.id)}/${p.id}.svg" width="${p.width}" height="${p.height}" alt="${esc(p.alt)}" loading="${loading}" decoding="async"><figcaption>${esc(p.label)}</figcaption></figure>`;

function arrangementSections(h, m) {
  if (!m.pictures) return '';
  const rows = m.rooms.map((r) => `<tr><th scope="row">${esc(r.name)}</th>${m.levels > 1 ? `<td>${r.storey ? 'Upper' : 'Ground'}</td>` : ''}<td>${approx(r.length_m, 1)} × ${r.width_m.toFixed(1)} m</td><td>${approx(r.area_m2, 1)} m²</td></tr>`).join('\n');
  return `<section aria-labelledby="arrangement">
    ${heading('arrangement', 'The arrangement')}
    <p>${esc(h.arrangement_note)}</p>
    <dl class="facts">
      <div><dt>Getting around</dt><dd>${esc(h.access_note)}</dd></div>
      <div><dt>What it costs</dt><dd>${esc(h.trade_off)}</dd></div>
      <div><dt>Not yet known</dt><dd>Structure, foundations and connections have not been engineered. Moving, cutting or stacking containers needs a structural engineer.</dd></div>
    </dl>
    ${homePicture(h, m.pictures[1], 'lazy')}
  </section>

  <section aria-labelledby="inside">
    ${heading('inside', 'Inside')}
    <div class="home-pictures">${m.pictures.slice(2).map((p) => homePicture(h, p, 'lazy')).join('\n')}</div>
    <div class="table-wrap" role="region" aria-label="${esc(h.name)} rooms" tabindex="0"><table>
      <caption>Rooms in ${esc(h.name)}. Sizes are approximate and measured inside the lining.</caption>
      <thead><tr><th scope="col">Room</th>${m.levels > 1 ? '<th scope="col">Floor</th>' : ''}<th scope="col">Size</th><th scope="col">Area</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
  </section>

  ${heatingSection(h, m)}${cadSection(h, m)}`;
}

function cadSection(h, m) {
  if (!m.cad) return '';
  const s = m.cad.stair;
  return `<section aria-labelledby="cad">
    ${heading('cad', 'CAD files')}
    <p><a class="action" href="../../models/homes/${m.cad.zip}" download>Download CAD files for ${esc(h.name)} (ZIP, ${m.cad.kb} KB)</a></p>
    <ul>
      <li><strong>IFC:</strong> a 3D building model with named walls, insulation layers, doors, windows and rooms. FreeCAD can read this format, and so can Blender with the Bonsai add-on.</li>
      <li><strong>DXF:</strong> a floor plan ${m.levels > 1 ? 'for each floor' : 'of the home'}, in millimetres. LibreCAD and QCAD can read this format.</li>
    </ul>
    ${s ? `<p><strong>The inside stair needs a redesign.</strong> There is only room for treads ${s.tread_mm} mm deep, and each step rises ${s.riser_mm} mm. That is too steep.</p>` : ''}
    <p class="small">These are concept models, not construction documents. You can change and share them under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>
  </section>

  `;
}

function heatingSection(h, m) {
  const q = m.heating, tall = m.levels > 1;
  const rows = q.zones.map((z, i) => `<tr><th scope="row">${tall ? (z.storey ? 'Upper floor' : 'Ground floor') : `Container ${i + 1}`}</th><td>${esc(z.rooms.join(', '))}</td><td>${esc(z.unit)}</td></tr>`).join('\n');
  return `<section aria-labelledby="heating">
    ${heading('heating', 'Heating')}
    <p>An electric heat pump outside feeds one low heater in each container. Each heater has its own thermostat, so the two containers are heated separately.</p>
    <div class="table-wrap" role="region" aria-label="${esc(h.name)} heating zones" tabindex="0"><table>
      <caption>Heating zones in ${esc(h.name)}</caption>
      <thead><tr><th scope="col">Zone</th><th scope="col">Rooms</th><th scope="col">Heater is in</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    <ul>
      <li><strong>Temperature.</strong> The model assumes ${q.setpoints.occupied_c} °C when someone is home and ${q.setpoints.unoccupied_c} °C when nobody is. Cooling starts at ${q.setpoints.cooling_c} °C.</li>
      ${tall ? `<li><strong>Upstairs and downstairs.</strong> ${q.hall ? 'Warm air rises up the stair, but the door to the stair hall can hold it back.' : 'Warm air rises up the open stair.'} The ground-floor heater should do most of the work, with the upper thermostat set lower.${q.hall ? '' : ' A door at the stair would hold the heat better; none is drawn.'}</li>` : ''}${q.hall ? '<li><strong>The stair hall.</strong> It is insulated but has no heater. The figures on this page count it as a heated room, so they are on the safe side.</li>' : ''}${q.link ? '<li><strong>The glass link.</strong> It loses heat faster than the insulated rooms, and the figures on this page count that loss. It needs insulated doors that close it off on cold nights; none are drawn.</li>' : ''}
      <li><strong>Shape.</strong> Less outside surface means less heat loss and less to build. This home has about ${q.surface.ratio.toFixed(1)} m² of walls, roof and floor facing the weather for each square metre of floor.${q.surface.shared_wall_m2 > 1 ? ` The two containers share about ${Math.round(q.surface.shared_wall_m2)} m² of wall, which needs no insulation or cladding.` : ''}${q.link ? ` The glass link adds about ${Math.round(q.surface.join_sides_m2)} m² of glass wall.` : ''}</li>
      <li><strong>Closed rooms.</strong> Bathrooms and bedrooms with the door shut need a small electric heater of their own. These are not drawn.</li>
      <li><strong>Steel walls.</strong> Steel carries heat out quickly. About ${q.wall_mm} mm of insulation goes outside the steel, which keeps the steel warm and lowers the risk of damp inside the walls.</li>
      <li><strong>Fresh air.</strong> A ventilator passes heat from the stale air going out to the fresh air coming in.</li>
      <li><strong>Controls.</strong> Thermostats should be within reach from a seat, with buttons you can feel, and should work without a phone.</li>
    </ul>
    <p><strong>Not solved yet: deep winter.</strong> At −30 °C this home needs about ${q.need_kw} kW of heat, and the heat pump modelled can give about ${q.pump_kw} kW. In an average January it would use about ${q.january_kwh} kWh of electricity a day, more than the solar panels can spare after household use. The thick insulation now drawn helps: the first version needed about ${q.first_kw} kW. The home still needs winter power${q.pump_kw < q.need_kw ? ', and a bigger heat pump' : ''} or a second heater. No safe place for a stove or pellet heater has been designed. <a href="../../design-lab/winter-heat/">Read the winter heating plan</a>.</p>
    <p class="small">These are estimates, not a heating design. <a href="../../design-lab/heat-pumps/">See the heat-pump study</a>.</p>
  </section>

  `;
}

export function legacyHomeRedirect(slug, name) {
  const href = `../${slug}/`;
  return `<!doctype html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${href}">
<link rel="canonical" href="${href}">
<title>${esc(name)} · moved</title>
</head>
<body>
<p>This ${esc(name)} page has moved to <a href="${href}">${esc(name)}</a>.</p>
</body>
</html>`;
}
