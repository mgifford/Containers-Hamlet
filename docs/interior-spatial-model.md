# Interior spatial model

**Schema:** `containers-hamlet-interior/v1`  
**Status:** Concept model for editing, drawings and prompts. Not a construction
model, code check or accessibility certificate.

## What it adds

The original Design Lab rooms are **longitudinal bands**: a start and end
position along a container, with a room type. They are useful for massing and a
simple programme, but they cannot represent a real bathroom, a kitchen run, a
door swing or a turning circle.

The interior model adds:

- room polygons in module-local metres;
- interior partitions;
- interior doors and the rooms they connect;
- references to exterior windows/openings;
- bathroom and kitchen fixtures;
- circulation routes;
- clearance and turning spaces;
- service/mechanical zones;
- provenance and accessibility assessment records.

The room bands remain in the data and remain editable in simple mode. The
interior model is additive and optional.

## Coordinate system

Interior coordinates are **module-local metres**, not world metres and not
container-relative percentage positions.

- origin: module centre at finished floor level;
- **x**: along the container length;
- **y**: across the container width;
- polygons: arrays of `[x, y]` points, counter-clockwise or clockwise;
- doors/partitions: points in the same module-local system;
- fixtures: centre position plus width/depth and rotation.

The clear envelope is derived from the nominal module dimensions minus a
documented lining allowance:

```
clear length = nominal length - 2 × 0.07 m
clear width  = nominal width  - 2 × 0.07 m
```

The allowance is conceptual. It is not a substitute for the actual wall, floor,
ceiling, service and finish build-up. A real design must use the selected
assembly and verified dimensions.

## Structure

```json
{
  "interior": {
    "schema": "containers-hamlet-interior/v1",
    "status": "authored | provisional",
    "clearances": {
      "circulation_width_m": 0.95,
      "turning_circle_m": 1.5,
      "door_width_m": 0.86
    },
    "rooms": [
      {
        "id": "b-bath",
        "name": "Bathroom",
        "type": "bathroom",
        "module": "m1",
        "level": 0,
        "polygon": [[1.1, -1.149], [3.4, -1.149], [3.4, 1.149], [1.1, 1.149]],
        "provenance": "authored",
        "sourceZoneId": "m1-z3",
        "openingIds": [],
        "accessibility": { "assessment": "not-verified", "notes": "" }
      }
    ],
    "partitions": [
      { "id": "b-p2", "module": "m1", "from": [1.1, -1.149], "to": [1.1, 1.149], "thickness_m": 0.1, "type": "partition" }
    ],
    "doors": [
      { "id": "b-d2", "partition": "b-p2", "type": "swing", "width_m": 0.85, "position_m": 0.5, "connects": ["b-kitchen", "b-bath"], "swing": "in" }
    ],
    "fixtures": [
      { "id": "b-wc", "room": "b-bath", "type": "wc", "position_m": [3.15, 0.85], "rotation_deg": 0, "size_m": [0.45, 0.5] }
    ],
    "circulation": [],
    "clearances": [
      { "id": "b-work", "room": "b-kitchen", "type": "work-zone", "center_m": [-0.2, 0], "size_m": [1.2, 0.6], "status": "not-verified" }
    ],
    "service": [],
    "provenance": {
      "method": "Authored concept interior",
      "source": "design-lab",
      "verification": "None. Conceptual; not a professional accessibility assessment."
    }
  }
}
```

Ids are stable and unique across rooms, partitions, doors and fixtures. Doors
reference a partition and two rooms; fixtures reference a room; rooms reference
a module and any exterior openings they use.

## Migration from room bands

`DesignInterior.migrate(design)`:

1. copies each zone into a rectangle spanning the clear module width;
2. preserves the zone name, type, start/end range and id in `sourceZoneId`;
3. marks the room `provenance: "inferred-from-zone"`;
4. marks the whole interior `status: "provisional"`;
5. records what was **not** inferable: partitions, door positions/swings,
   fixtures, clearances, circulation.

It does not invent a partition at a zone boundary. A zone boundary is a
programme band, not a wall.

The original zone data remains untouched. Imports of v2.0 designs without an
interior continue to work; the editor offers the migration and marks the result
provisional. Archived two-storey concepts are not silently converted.

## Validation categories

`DesignInterior.validate(design)` returns three separate lists:

### Invalid geometry

A demonstrable contradiction:

- room point outside the clear interior;
- invalid polygon or room area;
- overlapping rooms in the same module;
- partition outside the module;
- door without a partition or with unknown rooms;
- fixture outside its room;
- turning circle outside the room or blocked by a fixture;
- essential room disconnected from the door graph.

### Unresolved design

Information is missing or only inferred:

- no interior at all;
- provisional interior;
- inferred room;
- no doors, so connectivity cannot be assessed;
- bathroom without a 1.5 m turning circle when the home's accessibility target is `accessible`;
- kitchen without a modeled work-zone approach;
- low room coverage.

### Review required

Geometry looks plausible, but professional/manual assessment remains:

- door narrower than the 0.86 m project target;
- partition thickness outside a typical range;
- fixture overlap;
- turning circle not professionally verified;
- room accessibility not professionally verified.

Passing these checks is not code compliance and not accessibility conformance.

## Accessibility classification

`Model.accessibilityProfile()` now overrides a manually supplied
`fully-accessible-single-storey` classification when interior evidence is
missing. Selected homes report:

- `single-storey-step-free-candidate` only when all of the following are
  recorded: single storey, step-free entrance, essential ground-floor rooms,
  doors ≥0.86 m, bathroom 1.5 m turning circle, kitchen work zone, circulation
  ≥0.9 m, and a recorded path connection;
- `potentially-adaptable` when an accessible or adaptable target is declared but
  one or more evidence items remain unresolved;
- `accessibility-not-required` when physical accessibility is not a design target;
- `not-assessed` when the essential programme is not modeled.

No selected home is classified as fully accessible. Only two selected homes are
held to the accessible-washroom target. The candidate label still
requires professional assessment and evidence. CSA B651 and Ontario requirements
remain assessment targets, not claims of conformity.

## Demonstration interiors

### Woodland Cottage (`hamlet-woodland-cottage`)

- five rooms in one 40-foot module: bedroom, bathroom, entrance hall, kitchen
  and living;
- four partitions and four doors;
- a 2.8 m bathroom with a modeled 1.5 m turning circle;
- kitchen work zone and a 1.2 m circulation route;
- `access.target: "accessible"`.

This is the constrained accessible demonstration: a single 2.4 m-wide module can
fit a 1.5 m circle in a 2.8 m bathroom, but the plan is tight and needs
professional review. It does not have the generous double-width of Accessible
Garden Home.

### Accessible Garden Home (`hamlet-accessible-garden-home`)

- five rooms across two 20-foot modules placed **double-width**: living, kitchen,
  bedroom, bathroom and storage;
- four partitions, four doors;
- bathroom fixtures, kitchen counter, bed and table;
- kitchen work zone and a 3.0 m bathroom with a 1.5 m turning circle;
- the turning circle fits and the recorded doors are at least 0.9 m;
- `access.target: "accessible"`.

This is the generous accessible demonstration: the double-width pair supports a
real turning circle and circulation route. Both accessible homes remain
`potentially-adaptable` because shared-path grades, transfers and professional
review are unresolved—not because the washroom is missing.

### The other homes

Offset Stack, Courtyard Residence, Cross-Stacked Retreat and Solar Studio Stack
have authored concept interiors with partitions, doors, fixtures and, where
there are two floors, a stair. None of these four is an accessible unit. Their
bathrooms are 1.4 m deep and are not held to accessible-washroom clearances.

- **Offset Stack, Courtyard Residence and Cross-Stacked Retreat** put the
  bathroom on one long side with a 0.9 m passage beside it, so nobody walks
  through a bathroom to reach a bedroom.
- **Cross-Stacked Retreat:** the stair stands in an enclosed hall between the
  lower container and the support pier. The hall is a connection with
  `enclosed: true`, a wall thickness and its own `openings`. Its room keeps a
  `connection` id, and its polygon uses the coordinates of the lower module.
- **Solar Studio Stack:** the kitchen counter is under the stair, and the bed
  and desk share one open upper room.

- **Accessible Garden Home:** its two containers share a long wall. Each doorway
  through it is an `opening` in both containers, and the door belongs to a
  partition along the shared wall.

New imports without an interior still get provisional rooms from their bands.

### Links and stairs

`links` records ways between rooms that have no door:
`{ "id", "type": "open | connection | stair", "connects": [roomA, roomB] }`.
Stairs are fixtures of type `stair` with `rise_m: [from, to]` and a `direction`
such as `+x`. An optional `steps` gives the number of treads; the floor above is then
the last step, one riser over the top tread. A `stair-void` fixture marks the opening in the floor above.
Validation rejects upper rooms that no stair reaches, and the static check fails
if the opening is not over the stair. A `stair-void` also has `down`, the
direction of descent, and `guard`, the edges that need a guard. A `heater` fixture
is a low heat-pump console; every container in the six homes needs one. Headroom, guards and egress are not
checked.

## Drawings and prompts

- `DesignInterior.planSVG()` renders rooms, partitions, doors, fixtures,
  turning circles and inferred-room hatching with a title and description.
- The build publishes `<home>-interior-plan.svg` and an interior prompt.
- The illustration scene includes interior rooms, schedule, validation,
  accessibility evidence and canonical hash.
- `scene.interiorPrompt` is generated from rooms, dimensions, fixtures,
  openings and unresolved items.
- `interiorIllustrationPrompt` can be available while
  `interiorPerspective` remains false: room polygons support a detailed prompt,
  not a geometrically accurate perspective.

Interior edits change the design hash and invalidate dependent drawings,
scenes and prompts. Presentation-only style changes do not change the design
hash or the architectural floor plans.

## Limits

- No partitions are inferred from room bands.
- No interior camera, hidden-surface removal or perspective renderer.
- Furniture is optional and is not evidence of usability.
- Fixture dimensions are nominal concept sizes.
- No structural opening design, lintel sizing or services coordination.
- No code, fire, egress, acoustics, moisture or accessibility certification.
- No construction documents or BIM/IFC export.
