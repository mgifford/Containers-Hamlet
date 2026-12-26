# Home variation

Each of the six cabins uses the same kit, two containers, in a different arrangement. The arrangement is the idea of the home. Before December 2026 most cabins shared one of two rectangular footprints on the map, and the site pages, the map and the Design Lab each drew a different version of the same home.

## The six arrangements

| Cabin | Containers | Arrangement | What it gives | What it costs |
|---|---|---|---|---|
| A Cedar | two 20-ft | end to end with a glazed breezeway, one long gable roof | a view through the house, quiet bedroom side | more outside wall than one 40-ft container |
| B Birch | two 40-ft | stacked, the upper one slid 3.6 m | sheltered entry below, roof terrace above | steel under the overhang, stairs |
| C Pine | two 40-ft | L-shape around a courtyard | private outdoor room, all on one level | most outside wall, snow in the corner |
| D Moss | two 40-ft | upper one crosses at 90 degrees | meadow view, covered porch and entry | the most structural steel, stairs |
| E Fern | two 20-ft | wings turned 22 degrees either side of a garden room | two terraces facing one garden, step-free by design | an awkward joint to seal and roof |
| F Juniper | two 20-ft | small tower, the upper one slid 1.6 m | smallest footprint, studio above the cove | steep stair, no bedroom on the ground floor |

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

## Still open

- Offset Stack, Courtyard Residence, Cross-Stacked Retreat and Solar Studio Stack have room bands, not designed interiors.
- Guards, waterproofing and loading of the two roof terraces are not designed.
- The interior image descriptions for Woodland Cottage and Accessible Garden Home are blocked until they are rewritten for the new rooms.
- Nobody has measured how much the arrangements differ in energy use.
