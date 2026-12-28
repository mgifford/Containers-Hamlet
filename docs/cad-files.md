# CAD files for the six homes

Each home has a ZIP file on its own page. It holds:

| File | Format | Programs that read this format |
|---|---|---|
| `birch.ifc` | IFC4 building model, metres, Z up | FreeCAD, Blender with Bonsai, most building design programs |
| `birch-ground-floor.dxf`, `birch-upper-floor.dxf` | DXF release 12, millimetres | LibreCAD, QCAD, most CAD programs |
| `READ-ME.txt` | Text | Anything |

The loose files are in `models/homes/<home>/`, so changes can be compared on GitHub.
The licence is CC BY-SA 4.0.

## What is in the IFC model

- Walls with their recorded layers, and floors and roofs with their insulation.
- Doors and windows set in real openings, with their U-values.
- Rooms with names and floor areas, measured to the middle of partitions.
- Glazed links, porches, decks, stairs, guards, heaters, fittings, furniture and solar panels.
- A note on the building that says what has not been designed.

Up is project north. Each home is turned when it is placed on the hamlet map, so this is not true north.

## How the files are made

`tools/build.mjs` makes them from `data/design-lab.json`, the source of the drawings.

- `tools/lib/home-cad.mjs` turns a home into named parts.
- `tools/lib/ifc.mjs` and `tools/lib/dxf.mjs` write those parts. They use no packages.
- `tools/lib/zip.mjs` packs them.

Ids and dates are fixed, so a rebuild gives the same files. Edit the data, not the files.

## What is assumed

- The inner 66 mm of each wall stands for the lining and the steel corrugation.
- Door swings, the height of inside doors (2.03 m) and window frames.
- The position of posts, legs, handrails and piles. Pile depth is not known, so only the part above ground is shown.

## What is not designed

Structure, roof framing, bearings between containers, foundations, connections, fire and moisture control.
The files are concepts, not construction documents.

**The inside stair in Moss does not work yet.** It was drawn to climb 2.9 m, but the upper floor is 3.296 m
above the ground floor. The model stretches it to reach. Its steps then rise 219 mm on treads as short as
178 mm, which is too steep. Birch and Juniper have new stairs with 194 mm risers and 255 mm treads. See
[home variation](home-variation.md#stairs).

## Checks

`tools/check-design-lab.mjs` checks references, ids, openings, wall thickness, room areas, extents and the ZIP
contents. The files were also opened with IfcOpenShell 0.9 (schema and express rules) and ezdxf 1.4
(audit), with no errors. Those two are not part of the automatic checks. The files have not been tried in
FreeCAD, Blender, LibreCAD or QCAD.
