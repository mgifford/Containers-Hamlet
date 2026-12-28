// Public v1 concept-visualisation placeholder page. Code: MIT. Content: CC BY-SA 4.0.
import { designShellNav } from './design-nav.mjs';

const esc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const images = [
  {
    file: 'exterior-v1.avif',
    title: 'Exterior — long porch elevation',
    alt: 'AI-assisted concept visualisation of a single-storey timber-clad cabin on a rocky woodland site, with a metal roof, solar panels, covered porch, ramp and elevated piles. This is a v1 placeholder and does not show the chimney, ventilation terminals or service core.',
    note: 'Useful for massing, porch character, roof pitch, ramp and site mood. Not yet a model-verified exterior.'
  },
  {
    file: 'bedroom-v1.avif',
    title: 'Bedroom — view through the cabin',
    alt: 'AI-assisted concept visualisation of a small wood-lined bedroom looking through an open doorway to a kitchen and living area, with a large forest window. This is a v1 placeholder; the bedroom door, ventilation grilles and alarms are not shown.',
    note: 'Useful for the long, narrow container interior and warm material palette. It does not show the bathroom, door, transfer grilles, alarms or storage strategy.'
  },
  {
    file: 'living-v1.avif',
    title: 'Living and kitchen — stove wall',
    alt: 'AI-assisted concept visualisation of a compact wood-lined living and kitchen space with a sofa, wood stove, kitchen run and sliding door to a porch. This is a v1 placeholder; the stove has no visible exterior chimney, outside-air duct or clearance protection.',
    note: 'Useful for the linear living/kitchen arrangement and warm interior. The stove, kitchen exhaust and service wall are not yet resolved.'
  }
];

const homes = [
  ['Woodland Cottage', 'Single 40 ft, gable 24°, south porch, accessible', 'Level entrance/ramp, gable end, 2.8 m accessible bathroom in the interior view; no invented second storey.'],
  ['Offset Stack', 'Two 40 ft, upper offset 2.6 m, shed 8°, stair', 'Upper volume and offset, covered outdoor room, stair, transfer/cantilever review; do not show an unsupported balcony door as usable.'],
  ['Courtyard Residence', 'Two 40 ft L, flat/green roof, open courtyard', 'Courtyard relationship, touching corner and flat green roof; do not make it a generic long cabin.'],
  ['Cross-Stacked Retreat', 'Two 40 ft perpendicular, butterfly 12°, stair', 'Cross silhouette, butterfly roof, stair and small bearing area; no invented balcony where only a door is modeled.'],
  ['Accessible Garden Home', 'Two 20 ft double-width, canopy, 3.0 m accessible bathroom', 'Double-width plan, 1.2 m route, level entrance and accessible bathroom; this is one of the two accessible demonstrations.'],
  ['Solar Studio Stack', 'Two 20 ft aligned/offset, solar-ready shed 12°, compact stair', 'Compact two-storey volume, PV array, stair and roof penetrations; do not enlarge it into a wide cabin.']
];

export function visualisationsPage() {
  return `<!doctype html>
<html lang="en-CA">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Containers Hamlet v1 concept visualisation placeholders, with a documented list of missing ventilation, service, accessibility and model-reconciliation work for version 2.">
  <meta name="color-scheme" content="light dark">
  <title>Concept visualisations v1 | Containers Hamlet Design Lab</title>
  <link rel="stylesheet" href="../../style.css">
  <link rel="stylesheet" href="../style.css">
  <link rel="stylesheet" href="visualisations.css">
  <link rel="icon" href="../../assets/favicon.svg" type="image/svg+xml">
</head>
<body class="lab-page">
<a class="skip" href="#main">Skip to content</a>
${designShellNav(2, 'visualisations')}
<main id="main" class="lab-main">
  <p class="eyebrow">Design Lab · concept visualisations</p>
  <h1>Version 1 placeholders, and what version 2 must show.</h1>
  <p class="lede">These images are useful for atmosphere and massing. They are <strong>not model-verified exterior or interior records</strong>. They are published so people can visualise the direction while the next set is corrected.</p>
  <p class="notice"><strong>AI-assisted concept visualisations.</strong> They are not construction drawings, measured perspectives, accessibility evidence or proof of ventilation, structure or code compliance. Known missing items are listed below; do not use v1 as a specification.</p>

  <section aria-labelledby="gallery-title">
    <h2 id="gallery-title">The v1 images</h2>
    <p>All three are placeholders. The captions say what each image is useful for and what it does not show.</p>
    <div class="visual-grid">
      ${images.map((img, i) => `<figure class="visual-card">
        <img src="../../assets/concept-visuals/${esc(img.file)}" width="800" height="450" alt="${esc(img.alt)}" loading="${i === 0 ? 'eager' : 'lazy'}" decoding="async">
        <figcaption><strong>${esc(img.title)}</strong><br>${esc(img.note)}</figcaption>
      </figure>`).join('\n')}
    </div>
    <p class="small">The images are AVIF, 800 px wide, to keep them lightweight. They are not supplied as evidence files; the canonical SVG drawings and JSON remain authoritative.</p>
  </section>

  <section aria-labelledby="are-title">
    <h2 id="are-title">What these are — and are not</h2>
    <div class="table-wrap" tabindex="0" role="region" aria-label="Authority of the v1 concept images"><table><caption>Authority of the v1 concept images.</caption><thead><tr><th scope="col">They are</th><th scope="col">They are not</th></tr></thead><tbody>
      <tr><td>A mood and massing reference</td><td>A model-verified depiction of a selected home</td></tr>
      <tr><td>A prompt for discussion</td><td>A construction drawing or permit image</td></tr>
      <tr><td>An illustration of the intended material character</td><td>Evidence of ventilation, fire safety or accessibility</td></tr>
      <tr><td>A placeholder for a later, corrected set</td><td>A substitute for the canonical plans, sections and scene specification</td></tr>
    </tbody></table></div>
  </section>

  <section aria-labelledby="gaps-title">
    <h2 id="gaps-title">Known gaps in v1</h2>
    <ul class="gap-list">
      <li><strong>No exterior chimney</strong> even though the interior shows a wood stove. The stove also lacks a visible outside-air duct, hearth clearance and wall protection.</li>
      <li><strong>No ventilation terminals:</strong> no HRV/ERV intake/exhaust, bathroom exhaust, ducted kitchen hood or transfer grilles.</li>
      <li><strong>No service core:</strong> no meter/disconnect, panel, inverter/battery, water heater, heat-pump outdoor unit, plumbing vent or solar conduit.</li>
      <li><strong>No accessible bathroom view.</strong> The images cannot demonstrate the 1.5 m turning circle, door width, grab-bar blocking or curbless shower.</li>
      <li><strong>The container is hidden.</strong> The building reads as a conventional timber cabin; corner castings, module joints or an expressed steel frame are absent.</li>
      <li><strong>Geometry is not reconciled.</strong> Gable window size, porch depth, roof edge, foundation piles and opening positions need checking against the scene/model.</li>
      <li><strong>Fire, snow and water detailing are missing:</strong> no gutters/downspouts shown consistently, no snow guards, no ember-resistant vent screens or defensible-space strategy.</li>
    </ul>
  </section>

  <section aria-labelledby="v2-title">
    <h2 id="v2-title">Version 2 completion checklist</h2>
    <ol class="checklist">
      <li><strong>Reconcile geometry:</strong> use the canonical scene for modules, storeys, openings, roof, porch, foundation and camera. No invented windows, doors, lofts or furniture.</li>
      <li><strong>Show the ventilation path:</strong> two 200 mm insulated sleeves at opposite ends, low intake around 0.40 m, high exhaust, HRV/ERV, accessible filter, condensate drain, transfer grilles and bathroom undercut.</li>
      <li><strong>Resolve combustion:</strong> insulated exterior chimney, roof clearance, spark cap, dedicated 75 mm stove OAK, non-combustible hearth/wall shield, CO and smoke alarms, firewood clearance.</li>
      <li><strong>Resolve kitchen and bath:</strong> ducted range hood with makeup air, induction or documented gas supply, bathroom exhaust, 1.5 m turning circle, grab bars and curbless shower.</li>
      <li><strong>Show the service core:</strong> meter/disconnect or labelled off-grid service, panel, inverter/battery, water heater, heat-pump unit, plumbing vent, shutoffs and access panels.</li>
      <li><strong>Show solar/PV detail:</strong> conduit, rapid shutdown, flashed roof penetrations, snow guards and array-to-roof clearance.</li>
      <li><strong>Resolve water and fire:</strong> gutters, downspouts, rain-barrel overflow, drainage away from piles, ember-resistant vents and a non-combustible edge.</li>
      <li><strong>Prove accessibility:</strong> 1:12 ramp or level entrance, landings, 0.9 m doors, 1.2 m route, threshold, turning circle and bathroom fixtures.</li>
      <li><strong>Show container identity:</strong> at least one corner casting, module joint or exposed steel frame; explain the timber rainscreen.</li>
      <li><strong>Match the views:</strong> same sun/time, materials, window positions and porch geometry in exterior and interior images; no mismatched gable/roof.</li>
    </ol>
  </section>

  <section aria-labelledby="homes-title">
    <h2 id="homes-title">Do not clone this cabin for the other homes</h2>
    <p>Each selected home needs its own visual brief. The next set should show these differences, not apply the same long-cabin template.</p>
    <div class="table-wrap" tabindex="0" role="region" aria-label="Per-home visual brief for version 2"><table><caption>Per-home visual brief for version 2.</caption><thead><tr><th scope="col">Home</th><th scope="col">Massing / architecture</th><th scope="col">What the image must show</th></tr></thead><tbody>
      ${homes.map(([name, massing, show]) => `<tr><th scope="row">${esc(name)}</th><td>${esc(massing)}</td><td>${esc(show)}</td></tr>`).join('')}
    </tbody></table></div>
    <p class="small">Woodland Cottage and Accessible Garden Home are the two whole-home wheelchair-accessibility demonstrations. The other four are ordinary concept homes; their bathrooms are not held to accessible clearances.</p>
  </section>

  <section aria-labelledby="prompt-title">
    <h2 id="prompt-title">Prompt additions for v2</h2>
    <p>Add these as structured facts, not as a vague style note. The prompt must require the terminals to be visible in the named view.</p>
    <pre class="prompt-block" tabindex="0" role="region" aria-label="Version 2 prompt additions">Visible services:
- HRV/ERV: low intake 0.40 m, high exhaust, two insulated 200 mm sleeves, opposite ends, accessible filter, condensate drain.
- Kitchen: ducted range hood with grease filter and makeup air; induction cooktop unless propane supply is shown.
- Bathroom: ducted exhaust, 1.5 m turning circle, 0.9 m door, grab-bar blocking, curbless shower.
- Wood stove: insulated exterior chimney above roof, 75 mm dedicated outside-air duct, non-combustible hearth/wall shield, CO/smoke alarms.
- Electrical: meter/disconnect or off-grid service, panel, inverter/battery, labelled access panels.
- Solar: conduit, rapid shutdown, flashed penetrations, snow guards.
- Water: gutters/downspouts, rain-barrel overflow, plumbing vent, shutoffs and cleanouts.
- Accessibility: 1:12 ramp or level entry, landings, 1.2 m route, threshold.

Negative prompt:
No unvented stove, no stove without chimney/OAK/hearth, no recirculating hood where ducted is required, no gas cooktop without propane/CO, no bathroom without exhaust/turning space, no hidden service core, no blank service wall, no missing guardrail/ramp, no solar without conduit/shutdown, no invented windows/doors/lofts.</pre>
  </section>

  <section aria-labelledby="next-title">
    <h2 id="next-title">Where this goes next</h2>
    <ul>
      <li>Read the detailed brief: <a href="https://github.com/mgifford/Containers-Hamlet/blob/main/docs/visualisation-v2-brief.md">visualisation v2 brief</a>.</li>
      <li>Use the <a href="../illustration/">illustration pipeline</a> for generated scenes, prompts and manifests.</li>
      <li>Use the <a href="../editor/">editor</a> for the canonical geometry and interior validation.</li>
      <li>Use the <a href="../architecture/hamlet-woodland-cottage/">Woodland Cottage architectural gallery</a> as the drawing reference, not these images.</li>
    </ul>
    <p class="small">When v2 is generated, replace these placeholders or label each card with its scene hash and verification status. Do not silently promote an unverified image to a selected-home record.</p>
  </section>
</main>
<footer class="site-footer"><p><a href="../../index.html">Containers Hamlet</a> · <a href="../index.html">Design Lab</a> · <a href="../LICENSE.txt">AGPL-3.0-or-later</a> · <a href="../CONTENT-LICENSE.md">CC BY-SA 4.0 content</a></p></footer>
</body>
</html>`;
}
