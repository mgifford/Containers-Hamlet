# Home variation

Each of the six cabins uses the same kit, two containers, in a different arrangement. The arrangement is the idea of the home. Before December 2026 most cabins shared one of two rectangular footprints on the map, and the site pages, the map and the Design Lab each drew a different version of the same home.

## The six arrangements

| Cabin | Containers | Arrangement | What it gives | What it costs |
|---|---|---|---|---|
| A Cedar | two 20-ft | end to end with a slim insulated entrance hall between them, one long gable roof | a view through the hall to the lake, quiet bedroom side | more outside wall than one 40-ft container |
| B Birch | two 40-ft | stacked, the upper one slid 3.6 m | sheltered entry below, roof terrace above | steel under the overhang, stairs |
| C Pine | two 40-ft | L-shape around a courtyard, the end of one against the side of the other | private outdoor room, all on one level | most outside wall, snow in the corner |
| D Moss | two 40-ft | upper one crosses at 90 degrees | meadow view, covered porch and entry | the most structural steel, stairs |
| E Fern | two 20-ft | side by side, one slid 1.6 m past the other, under one roof | a sheltered entrance and a bedroom porch in the open corners, step-free by design | narrow rooms, and a long joint to seal |
| F Juniper | two 20-ft | small tower, the upper one slid 1.9 m | smallest footprint, studio above the cove | stair takes a strip of both floors, no bedroom on the ground floor |

## Joins between containers

A join should add as little outside surface as possible. Every extra square metre of wall, roof, floor or glass loses heat and costs money to build. In order of preference:

1. **Share a wall or a floor.** Stand containers side by side, or stack them. The shared part needs no insulation or cladding.
2. **Use a short, insulated link** when the containers have to stand apart.
3. **Use glass only where it earns its place.** In the heating figures, a square metre of glass loses about six times more heat than a square metre of insulated wall.

Fern used to be two angled containers with a glazed garden room between them. It is now a slipped pair that shares 4.5 m of wall. A container that shares a wall records it in `shared_face` and `shared_m`, the part of that face that touches, measured from its west end. No insulation or cladding is drawn there.

Pine used to turn a 2.4 m glass corner. The end of one container now stands directly against the long side of the other, so it needs no link. Cedar had a 3.1 m glass breezeway. It now has a 1.7 m insulated hall with a solid entry door and a narrow window on the path side, and one glass door on the lake side. Cedar's hall is smaller than the breezeway, so it has a little more outside surface for each square metre of floor than before (4.8 m², not 4.7 m²). It still loses less heat, because insulated wall replaced most of the glass.

`outsideSurface()` in `site/js/design-model.js` measures each home from its drawing. The heating figures use the same areas.

| Cabin | Floor inside | Outside surface | Outside surface for each m² of floor | Join |
|---|---|---|---|---|
| A Cedar | 34 m² | 162 m² | 4.8 m² | slim insulated hall |
| B Birch | 59 m² | 246 m² | 4.1 m² | stacked |
| C Pine | 59 m² | 274 m² | 4.6 m² | shared wall at the corner |
| D Moss | 74 m² | 308 m² | 4.2 m² | stacked, with an insulated stair hall |
| E Fern | 30 m² | 132 m² | 4.5 m² | shared wall |
| F Juniper | 30 m² | 137 m² | 4.6 m² | stacked |

"Outside surface" is walls, windows, doors, roof and lowest floor. "Floor inside" includes links. Smaller homes always have more surface for their floor area, so compare homes of a similar size. The sealed joints are not designed.

None of this is engineered. The stacks need a structural engineer for the load path, the overhangs, the foundations and wind and earthquake loads. More complex shapes have more outside wall for the same floor area, so they lose more heat and use more material. The main page says this too.

## One source per cabin

`data/design-lab.json` holds the only model of each cabin. `data/site.json` names it in `design_lab_home` and `model`, and adds position, rotation and the short arrangement text.

- `tools/lib/home-site.mjs` turns the Design Lab model into the parts drawn on the map and in the view diagrams, with its footprint and floor area.
- `tools/lib/home-portrait.mjs` draws the two outside pictures and one cutaway per floor for each cabin. They are static SVG files made at build time, with no photographs, WebGL or extra script.
- Look inside shows those cutaways for the cabins. The lodge keeps the live cutaway explorer.
- `tools/check.mjs` fails if the map footprint, the drawings or the interior rooms stop matching the model.

## What stays separate

- `data/cabin-a.json` and `data/cabin-20.json` are now labelled as the one-container study and the short-container study. They keep their drawings and downloads. No cabin on the map uses them.
- `data/cabin-pair.json` is the earlier two-container explorer model. The site no longer uses it, but the static check still builds it.

## Stairs

The three two-storey homes each have two stairs. Both are concepts.

| Home | Inside | Outside |
|---|---|---|
| Birch | quarter-turn, 0.86 m wide, 194 mm risers, 255 mm treads | ground to the west edge of the roof terrace |
| Moss | in an enclosed hall: quarter-turn, 0.86 m wide, 194 mm risers, 255 mm treads | two flights and a landing, up to a door on the upper landing |
| Juniper | quarter-turn, 0.86 m wide, 194 mm risers, 255 mm treads | ground to the west edge of the roof terrace |

In all three homes, the opening in the upper floor gives about 2.1 m of headroom over the steps, before ceiling linings. Glass beside a stair needs safety glazing. To make room:

- Birch lost 0.1 m of its upper bathroom, and its upper sofa moved east.
- Birch's dining table, heater and upstairs desk moved, so the ways between the front door, the stair and every room stay at least 0.84 m wide.
- Juniper's upper container slides 1.9 m, not 1.6 m, so there is room to pass the bed at the top of the stair.
- Juniper lost the wall between its upper bedroom and studio, and an armchair. The kitchen counter moved under the stair, where cooking needs a fire and ventilation review.
- Moss has an enclosed, insulated stair hall under the upper container, between the house and the support pier. Its containers cross at right angles, so a normal stair at the crossing would block the upstairs passage. The front door is now in the hall. The old stair corner became a sitting room. The pier and the outside stair moved about 0.6 m north, and the upstairs bathroom moved south.

The stair hall is new building work. Its foundations, joints with the containers and details are not designed. It has no heater. The energy figures count it as a heated room, which overstates its heat loss a little.

Each concept records outside stairs in `external_stairs` as landings and flights in world metres. The home pictures, plans, elevations, axonometric drawings and site map all read them. Snow, ice, handrails, foundations and use as an escape route are not designed.

## Insulation

The homes were redrawn in December 2026 with the thicker insulation from the [winter heating plan](https://mgifford.github.io/Containers-Hamlet/design-lab/winter-heat/). Each container records it in `insulation`:

| Field | Value | Where |
|---|---|---|
| `thickness_mm` | 330 | walls: 320 mm wood fibre and a 10 mm thermal break. The 25 mm cavity and 20 mm cladding bring the finished face to 375 mm outside the steel. |
| `roof_mm` | 490 | wood fibre above an exposed roof |
| `lower_roof_mm` | 380 | roof or terrace beside an upper storey: about 275 mm foam board, then drainage and decking |
| `floor_mm` | 220 or 390 | 220 mm foam board under a ground-floor container; 390 mm wood fibre under an overhang |

`roof_mm` switches on the outer shape (`Energy.skinOf`, `skinCorners`, `roofLift`, `soffits`). Concepts without it draw as before. Rooms, floor area and stacking checks still use the steel box.

- The floor stays 0.6 m above the ground, so ramps do not get longer. About 380 mm stays open underneath, below the project's own 450 mm check, so the model raises a warning.
- Foam board is used only where space is tight. It usually has a higher carbon cost to make than wood fibre. No carbon figure has been calculated.
- A container with finished walls is about 3.19 m wide. It needs an oversize-load permit, or insulation fitted on site.
- Cedar, Pine and Moss moved less than a metre on the site to stay clear of a stream, a path and a rock outcrop.
- `energy.thermal.first_version` keeps the earlier values so the saving can still be shown.

Fixings through 320 mm of board, damp control, snow load on the thicker roofs and drainage of the terraces are not designed.

## Heating

Each container is one heating zone with one low heat-pump console, recorded as a `heater` fixture. The heating section on each home page takes its numbers from `site/js/design-thermal.js`. Deep-winter heat and power are not solved. See [`heat-pump-energy-assessment.md`](heat-pump-energy-assessment.md).

## Still open

- The interiors are concept plans. Headroom on the stairs, clear widths, storage, plumbing and ventilation are not verified. The upper bathrooms in Birch and Moss have no window.
- Guards, waterproofing and loading of the two roof terraces are not designed.
- Nobody has measured how much the arrangements differ in energy use.

## Power and backup heat in the buildings

Each home now has a place for its battery cupboard, heat pump, electrical panel and electric heaters. Positions and checks are in [electrical-solar-battery.md](electrical-solar-battery.md). Pellet heaters are no longer recommended: with clear space around the heater and its flue 1.2 m from openings, only Birch and Pine have a place for one.

- Juniper's panel is upstairs, because the ground floor has no clear wall for it.
- Cedar's bedroom has a heat pump unit, so its electric heaters are in the bathroom and living room.
