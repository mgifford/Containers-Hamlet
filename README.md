# Containers Hamlet | Phase 2

Six individual woodland retreats that happen to share a community.

A fictional 15-acre Canadian Shield hamlet beside Heron Lake: six homes, one common lodge, a beaver meadow, rock ridges, mixed forest and a community land trust. Three selected homes are single-storey and three are two-storey container homes. Phase 3 adds a real interior spatial model: room polygons, partitions, interior doors, fixtures, clearances and circulation. Two homes—Woodland Cottage and Accessible Garden Home—are designed as whole-home wheelchair-accessible demonstrations; the other four are ordinary concept homes and are not held to accessible-washroom targets. The selected homes are Woodland Cottage, Offset Stack, Courtyard Residence, Cross-Stacked Retreat, Accessible Garden Home and Solar Studio Stack. The Design Lab generates floor plans, an interior plan, four elevations, building sections, roof plans, isometrics and summer/winter solar studies from one canonical model; reports invalid, unresolved and review-required conditions instead of hiding them; and reconciles the selected footprints with the older site models. It now also carries a canonical residential energy model (68 panels / 30.6 kWp across the six homes) and a quantified heat-pump assessment that keeps household demand and the reference arrays unchanged while exposing the additional winter electricity, panels, battery and inverter capacity. The illustration pipeline now generates interior prompts from modeled rooms, fixtures and constraints without claiming perspective accuracy. The preserved Phase 1.5 community guide, Phase 1.3 landscape and Design Studio, authoritative Cabin A and lodge models, downloads, cutaway explorer and validation workflow are all retained. This is a **vision and collaboration project**, not a real property, development proposal, lease offer, engineering design or building permit package.

**Why it might matter:** [A story of change](docs/story-of-change.md) describes the idea behind the buildings, who should hold power over the land, and where the story could be wrong. It is for discussion. Nothing in it has been built, tested or agreed.

Phase 2 preserves the Phase 1.2 landscape, the authoritative Cabin A and lodge models, every original Design Lab concept, all drawings, downloads, the cutaway explorer and the validation workflow. The original nine concepts are retained as an archive and migrated to the v2 schema. The common lodge keeps its single-storey default. The v0.1 and v1.0 schemas still import through explicit migrations. See the [visualisation prompt set](docs/visualisation-prompts.md) for image-generation prompts for every room, approach view, nature view and outdoor seating space, the [`architecture and diversity audit`](docs/architecture-diversity-audit.md), [`architectural variation`](docs/architectural-variation.md), [`stacked containers`](docs/stacked-containers.md), [`structural review`](docs/structural-review.md), [`accessibility`](docs/accessibility.md), [`implementation report`](docs/implementation-report.md), [`LICENSING.md`](LICENSING.md), [`docs/phase-1.5.md`](docs/phase-1.5.md), the [gallery/thermal extension](docs/phase-1.3-extension.md), the [envelope/vegetation extension](docs/phase-1.3-envelope-vegetation.md), the [foundations and access study](docs/foundations-and-access.md), the [container patterns and security study](docs/container-patterns.md), the [home variation notes](docs/home-variation.md), the [fire-resilience study](docs/fire-resilience.md), the [two-storey study](docs/two-storey.md), the [community resilience and water study](docs/resilience-water.md) and the [site-structure and page-weight notes](docs/site-pages.md), the [residential energy model](docs/residential-energy-model.md) and the [heat-pump assessment](docs/heat-pump-energy-assessment.md).

## Design Lab

- Gallery: `/design-lab/` — six hamlet residences, a nine-concept archive and the common lodge. Every design has an architectural page with combined and floor-specific plans, four elevations, a section, exploded levels, isometric, cutaway, porch detail, winter view, summer/winter solar studies, approximate window exposure, an envelope wall section, a solar section and an elevated foundation section. The six are also compared at `/design-lab/residences/`; the vegetation guide at `site/design-lab/vegetation/` covers the four planting systems.
- Energy comparison: `/design-lab/residences/` now includes a six-home energy table, and `/design-lab/energy/` adds a static comparison, monthly tables and an accessible energy explorer with a heat-pump summary. `/design-lab/heat-pumps/` quantifies heating and cooling demand, incremental electricity, additional panels, battery, inverter, resilience strategies and passive alternatives for all six homes.
- Editor: `/design-lab/editor/` — nine editable concepts: the six hamlet residences plus the three archive presets Woodland Retreat, L-Shaped Haven and Woodland Courtyard. The editor has a level selector, explicit module elevations, stack/align/offset/rotate/perpendicular operations, support inspection, roof-form controls, accessibility and stair controls, floor-specific plans, four elevations, a section, exploded levels, solar studies and an axonometric massing preview. The common lodge remains a developed concept with its original single-storey default.
- Six further homes and the common lodge are clearly labelled **inspiration only**, with source JSON, five generated views, solar tilt/azimuth and comparison entries.
- The editor supports independent module position and rotation, 20/40-foot modules, openings, screened porches, decks, independent climbing-plant trellises, living walls, edible planter walls, evergreen privacy screens, timber connectors, interior room bands, rigid-board/mineral-wool/wood-fibre/spray-foam/hybrid exterior assemblies with wall sections, roof/floor insulation, thermal-bridge mitigation, rainscreen and air/vapour strategy, window performance, shading, HRV/ERV, cold-climate heat pump, cladding, roof and colour, material intent, a summer/winter view, 39° due-south tilted solar with winter-60°/summer-30° options, canonical panel count, panel dimensions, tilt, azimuth, mounting surface, placement offset, battery capacity, household profile and live energy revalidation, elevated helical-pile foundations with no-compaction intent, approximate window exposure, click a module on the plan to select it, undo/redo, reset, JSON import/export, SVG exports, a design summary, a ZIP bundle and an illustrative hamlet preview.
- No login, account, upload, backend, WebGL or third-party runtime request. Designs stay in the browser until downloaded. The architectural gallery uses no auto-advancing carousel; keyboard buttons, arrow keys and a show-all alternative are available.
- Editor warnings cover invalid geometry, engineering concerns, accessibility concerns and items needing professional review. They are not a building code assessment.

## Cabin services

Design Lab studies for the off-grid building services:

- [`docs/passive-ventilation.md`](docs/passive-ventilation.md) — Cabin A end-to-end filtered ventilation, low-wattage fan assist, pollen/pest/rain exclusion and four seasonal operating modes.
- [`docs/wood-heat-thermal-mass.md`](docs/wood-heat-thermal-mass.md) — Cabin A stove sizing, hearth and masonry heat wall, ventilated air gap, exterior-insulation protection, OAK and CSA B365 clearance caveats.
- [`docs/electrical-solar-battery.md`](docs/electrical-solar-battery.md) — Cabin A hybrid AC/DC service, interior conduit routing, PV entry, indoor vs outdoor LiFePO₄ battery placement and steel-shell bonding.
- [`docs/lighting-cameras-security.md`](docs/lighting-cameras-security.md) — warm LED lighting, kitchen/living/bedside circuits, security timers, local-only wildlife/security cameras and container blind spots.
- [`docs/multi-container-services.md`](docs/multi-container-services.md) — companion spec for the two-container pairs (Cabins B, D and E) and the Common Lodge.
- [`docs/residential-energy-model.md`](docs/residential-energy-model.md) — the canonical household load model, 450 W arrays, monthly generation, battery autonomy and resilience scenarios for the six selected homes.
- [`docs/heat-pump-energy-assessment.md`](docs/heat-pump-energy-assessment.md) — heating and cooling demand, temperature-dependent COP, incremental electricity, additional panels and battery, strategies and passive alternatives. Heat pumps are additional to the baseline, not a replacement for it.

These are conceptual studies, not construction drawings or engineering approvals. Stove work requires a WETT-certified installer; ventilation, structure, fire and accessibility work require the relevant professionals and the authority having jurisdiction.

## Start

1. In **Settings > Pages**, select **GitHub Actions** as the build and deployment source. The included workflow checks the generated files and publishes `/site` on pushes to `main`.
2. Open `site/index.html` locally to preview the main site without a build step. The Design Lab editor uses ES5-style classic scripts and works from the GitHub Pages site; a local server is recommended for `/design-lab/` because of browser file restrictions.
3. Change the design in `data/site.json`, `data/cabin-a.json`, `data/lodge.json` or `data/design-lab.json`, then regenerate:

   ```sh
   node tools/build.mjs       # Node.js 22+ (CI uses 26 LTS, see .nvmrc), no dependencies
   node tools/check.mjs       # 520 main-site static checks
   node tools/check-design-lab.mjs   # Design Lab schema, geometry, interior, illustration, migration and pattern-language checks
   node tools/check-energy.mjs       # residential energy and battery tests
   node tools/check-heat-pump.mjs    # thermal and heat-pump tests
   npm install
   npm run test:browser       # main-site browser checks
   npm run test:design-lab    # Design Lab browser checks
   npm run test:energy        # energy explorer and editor browser checks
   npm run test:heat-pumps    # heat-pump page, charts and explorer browser checks
   ```

   The build refuses data that cannot be built or that breaks a site rule, such as a home inside the shoreline setback, an overlapping container module, a porch beyond its face, or a concept with no valid editable presets. See [`docs/data-model.md`](docs/data-model.md) and [`docs/design-lab.md`](docs/design-lab.md).

   If Playwright's browser download is unavailable, set `CHROMIUM_PATH` to an installed Chromium or Chrome for Testing binary.

## Resident pages

- `/community/` — what the hamlet is, private/shared/hypothetical questions.
- `/community/story/`: a short, plain-language version of [the story of change](docs/story-of-change.md).
- `/community/scenarios/` — six resident situations linked to existing homes.
- `/community/ownership/` — ownership, lease, membership, governance and protections.
- `/community/costs/` — cost categories and a user-entered worksheet; no invented prices.
- `/community/roadmap/` — ten-stage feasibility sequence.
- `/living/` — practical life, tradeoffs and accessibility limits.
- `/participate/` — contribution paths without a contact database.
- `/community/usability/` — testing plan and results template, not a completed test.
- `/licensing/` — current/intended licence matrix.

## Main site

The site includes:

- a to-scale fictional landscape with terrain relief, 2 m contours, lake, beaver meadow, seasonal drainage, woodland stands, rock outcrops, clearings and building benches
- six individually oriented homes and a common lodge, with principal view arrows and generated view diagrams
- an interactive hamlet map with layers for terrain, buffers, woodland, rocks, clearings, potential building areas, paths, views and construction
- structured, keyboard-accessible home briefs
- Six cabins, each a different arrangement of two containers, with outside pictures and a cutaway of every floor ([home variation](docs/home-variation.md)) and [CAD files](docs/cad-files.md) in open formats (IFC and DXF)
- Common lodge and one-container study drawings, and a cutaway explorer for the lodge
- material passports, provenance and a review register
- downloadable site, terrain, home, drawing and 3D assets
- a long-form community, construction and adaptability narrative
- a **Design** section that introduces the Design Lab, its floor-specific plans and elevations, the common lodge concept, its thermal and envelope options, its vegetation systems, its elevated foundations and footbridge study, its six-home comparison and its comparison tool

No tracking, data-collecting forms, cookies, remote scripts, web fonts or WebGL dependency. The first page view remains below 120 KB compressed. The whole published site is about 7.7 MB, under the 7.75 MB budget for sixteen concepts, their detailed drawing sets, interior plans, six illustration packages, the pattern-language Explorer, the six-home pattern lens, the energy model and explorer, the heat-pump assessment, and v1 concept placeholders. The budget was raised from 6.5 MB after the energy and heat-pump work; the initial page view did not grow.

## The fictional landscape

Everything is generated deterministically from `data/site.json` with seed `1202`:

- 15 acres / 6.07 ha, computed from an irregular parcel polygon
- Heron Lake along the west edge, with a beaver-influenced inlet
- a beaver meadow wetland, seasonally connected by two drainage channels
- a north ridge, south knoll, rock outcrops and mixed woodland stands
- small graded building benches, so homes sit on believable ground rather than a flat plane
- illustrative no-build buffers: 30 m shoreline, 30 m wetland, 10 m drainage, 8 m rock (not legal setbacks)
- one entrance, shared parking, an accessible drop-off, walking paths and a narrow emergency/construction track
- no private driveways and no road to any home

The elevation grid is exported to `site/data/terrain.json`; `site/data/homes.json` carries the home briefs and computed observations.

## Design Lab data flow

```
data/design-lab.json (schema v2.0 + optional interior v1)
   ├─ concepts (16: 9 legacy, 6 selected homes, common lodge)
   ├─ modules with storey + elevation_m + support, openings, zones, porches, decks, connections
   ├─ interior rooms, partitions, doors, fixtures, clearances, circulation
   ├─ per-home accessibility target (accessible, adaptable, not-required)
   ├─ levels, roof_form, review register, accessibility evidence
   └─ provenance, material notes, warnings (derived)
        ↓ tools/build.mjs + site/js/design-model.js
site/design-lab/views/*.svg            plans (combined/ground/upper), per-level interior plans,
                                       4 elevations, section, roof plan, isometric, solar studies
site/design-lab/data/*.json            downloadable source
site/design-lab/illustration/          six prompt/scene/manifest packages
site/design-lab/concepts.js            editor presets
site/design-lab/site-data.js           hamlet preview
site/design-lab/index.html             gallery
site/design-lab/residences/            six-home comparison, including energy and heat pumps
site/design-lab/energy/                energy comparison and accessible explorer
site/design-lab/heat-pumps/            heat-pump assessment, charts and explorer
site/design-lab/editor/                editor
```

The [`Pattern Language Explorer`](https://mgifford.github.io/Containers-Hamlet/design-lab/pattern-language/) extends the Design Lab. Start with the [design philosophy](docs/design-philosophy.md), [pattern-language method](docs/pattern-language.md), [evaluation methodology](docs/pattern-methodology.md) and [Phase 0 audit](docs/pattern-language-audit.md); the current [implementation report](docs/pattern-language-implementation-report.md) records Phases 0–5; the [scenario comparison](docs/scenario-comparison.md) records the baseline and two schematic alternatives, the [pattern lens](docs/pattern-lens.md) records the initial room-level annotations, and the [evaluation framework](docs/evaluation.md) records six open resident sequences with no completed observations. Page-splitting, lazy-loading and download-compression decisions are recorded in [`docs/page-weight-refactor.md`](docs/page-weight-refactor.md). The v1 concept-image placeholders and the version 2 completion brief are documented in [`docs/visualisation-v2-brief.md`](docs/visualisation-v2-brief.md); the seventeen v2 image descriptions and their visible-services layer are in [`docs/image-descriptions.md`](docs/image-descriptions.md) and [`data/image-descriptions.json`](data/image-descriptions.json); the local image-generation pilot and its findings are in [`docs/image-generation-findings.md`](docs/image-generation-findings.md); the pattern-led, reference-conditioned generation harness is documented in [`docs/reference-conditioned-generation.md`](docs/reference-conditioned-generation.md) and run with `node tools/generate-reference-images.mjs`. The existing `data/cabin-a.json` remains authoritative for Cabin A. The interior model is documented in [`docs/interior-spatial-model.md`](docs/interior-spatial-model.md); the Phase 3 audit and limitations are in [`docs/phase-3-audit.md`](docs/phase-3-audit.md) and [`docs/phase-3-implementation-report.md`](docs/phase-3-implementation-report.md). `tools/lib/design-adapter.mjs` provides an explicit, reported conversion in both directions; it never writes Cabin A data and lists everything it cannot preserve.

## Assets

Generated from the JSON (do not edit by hand; edit the data and rebuild):

- `site/assets/site-plan.svg`: the fictional 15-acre property in metres, with terrain relief, contours, water, wetland, woodland, rocks, clearings, buffers, paths, tracks, parking, view arrows, crane mats, homes and lodge at true scale.
- `site/assets/lake-impression.svg`: an original concept impression of a lake-edge home. Illustration, not a surveyed view.
- `site/assets/views/<home>.svg`: a plan-centred view diagram for each home and the lodge.
- `models/cabin-a/*` and `models/lodge/*`: floor plans, elevations, sections, axonometrics, cutaways, OBJ and MTL.
- `site/design-lab/views/<concept>-{plan,plan-ground,plan-upper,elevation-*,section,exploded,solar-*,exterior,cutaway,porch,winter}.svg`: generated views per Design Lab concept.
- `site/design-lab/data/*.json`: downloadable concept designs.
- `site/data/site-analysis.json`, `site/data/terrain.json`, `site/data/homes.json`: computed siting, access and view observations.

Source:

- `data/*.json`: human-readable concept data, with provenance, material passport and required reviews.
- `site/js/model.js`, `site/js/render.js`: shared geometry and SVG renderer for the one-container study and the lodge.
- `tools/lib/home-site.mjs`, `tools/lib/home-portrait.mjs`: map footprints and pictures of the six cabins, made from `data/design-lab.json`.
- `site/js/design-schema.js`, `site/js/design-model.js`: Design Lab schema, migration, geometry, assessment and SVG views.
- `site/design-lab/editor/editor.js`: the editor application.
- `tools/`: generator, concept views, static tests and browser tests.

## Construction intent

Workshop fabrication and fit-out; staged transport; minimal suitable engineered foundations; small graded benches; preplanned crane and emergency access on temporary matting; removable and repairable assemblies; external continuous insulation and a ventilated rainscreen; selective foam only after assessment; green roofs and walls only after structural, fire, moisture, biodiversity and maintenance review; native planting and monitoring. Reused containers are **not** assumed to outperform conventional timber construction. Details: [`docs/build-strategy.md`](docs/build-strategy.md).

## Important cautions

All plans are **illustrative, not permit-ready**. Shipping containers need structural verification, especially where walls are cut. Exterior insulation, vapour and air control, thermal bridging, freeze-thaw, condensation, snow loads, fire separation and ventilation require professional detailing for the actual Canadian location. Roof gardens require engineering for saturated soil and snow loads. A wetland and shoreline may be regulated. A 15-acre parcel does not imply permission for six residences or rentals. Ground lease and container ownership terms require provincial legal advice.

The depicted site is fictional; no cadastral, contour, lidar, photographic, coordinate or environmental survey is represented. The terrain is an invented formula with seeded roughness and assumed building benches. Contours, view diagrams, buffer widths, slope limits, crane reach, lane widths, parking counts and path alignments are placeholders. Dimensions are conceptual. The 40-foot high-cube shell is represented by approximate external dimensions 12.192 × 2.438 × 2.896 m; confirm the actual container and clear interior after insulation and services. Accessibility notes are intentions to verify against CSA B651 and the applicable code; several rooms are known not to meet turning-space expectations.

Some neighbouring buildings may be visible. The layout aims for privacy through placement, orientation, terrain and trees; it does not guarantee visual isolation. The view assessment is a geometric and canopy observation, not a sightline study or privacy score.

## Accessibility

The website targets WCAG 2.2 AA and is tested in CI with axe-core and scripted keyboard, reflow, text-spacing, motion and colour-scheme checks. The Design Lab gallery, architectural slideshows and vegetation guide are progressive enhancements over static HTML; the editor uses native form controls, labelled inputs, visible focus, live status messages, undo/redo and keyboard-operable actions. The slideshow has no auto-advance, visible Previous/Next and Show-all controls, arrow-key support, descriptive captions and a non-carousel alternative. Every generated view has a title and description; the hamlet preview has a text alternative. It has not yet been tested with screen readers or by disabled people. See [`docs/accessibility.md`](docs/accessibility.md).

## Licence

- Core Containers Hamlet code: MIT (`LICENSE`).
- Core original text, site illustration, SVG drawings, OBJ geometry and data: CC BY 4.0 (`CONTENT-LICENSE.md`).
- Design Lab code under `site/design-lab/`, `site/js/design-*.js` and the Design Lab adapter: **AGPL-3.0-or-later** (`site/design-lab/LICENSE.txt`).
- Original Design Lab documentation, diagrams, wall sections, concept data and generated views: **CC BY-SA 4.0** (`site/design-lab/CONTENT-LICENSE.md`).
- Third-party notices: `site/design-lab/THIRD-PARTY-NOTICES.md`.

Third-party plans are **not bundled** because free download is not the same as an open redistribution licence. No café photographs are bundled or published: redistribution rights were not confirmed, so they were used only as private reference. Supplier links (Ecohome, GSky, LiveWall, Wallemi and building-science sources) are references only; no supplier diagrams, photographs or product designs are copied. The Common Lodge is an original interpretation of the written brief, not a reproduction of a photographed building or interior. Attribution required for adapted content. Contributors must confirm rights and provenance.

## What Phase 1.3/1.5 deliberately leaves out

- A generic home builder; the project remains container-focused.
- Direct drag-and-drop manipulation of every component (numeric/keyboard controls and click-to-select are the current route).
- An hourly building-performance simulation or a certified heating/cooling load calculation. The energy and heat-pump models are transparent concept estimates with assumed U-values, airtightness, gains, climate and equipment curves; they require professional design. Structural, geotechnical, hygrothermal, fire, acoustic, carbon, cost and life-cycle calculations remain outside scope.
- A full 3D walkthrough or construction documents. The six homes have concept [CAD files](docs/cad-files.md) (IFC and DXF); the lodge and the design editor do not.
- Public repository write access or a design submission service.
- Rental booking, financial modelling, legal lease templates or real property mapping.
- Final housing designs or a claim that every configuration is buildable.
- A backend service.

Six homes and the common lodge remain inspiration-only. The editor supports one to three containers; more would need a different structural and transport story.

## Next

- Add the common lodge to the detailed interior set.
- Professionally verify the two accessible demonstrations, especially the constrained Woodland Cottage, against CSA B651 and applicable Ontario requirements.
- Add a direct-manipulation plan editor with complete keyboard equivalents and undo/redo.
- Add structural, envelope, fire, transport and accessibility review workflows with named reviewers.
- Add a contributor submission process through pull requests, without public write access.
- Test with screen readers and disabled people, and with architects, engineers and builders.
- Extend the existing Design Lab editor with direct manipulation, a proper hourly hygrothermal/energy model, geotechnical/foundation and bridge design, planting and irrigation design, more housing variants and a professional review workflow without pretending to be a code or engineering check.
- Test heat-pump controls, wood-heat backup and accessible heating with residents; obtain mechanical, electrical and ground-source reviews before any equipment decision.
EOF