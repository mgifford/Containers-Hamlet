# Community resilience and water

This extension adds a hamlet-scale resilience brief and a separate water-cycle guide. Both are design briefs, not emergency, fire-water, potable-water or sewage approvals.

## Beyond one house

`/design-lab/resilience/` covers:

- **Forest fire beyond Ontario FireSmart/compliance:** access, shared fire water, cross-parcel fuel maintenance, community wildfire protection plan, named roles, evacuation and recovery.
- **Heat:** multi-day heat without air conditioning, external shading, night ventilation, cool shared refuge and smoke filtration.
- **Flood:** overland flow, culverts, swales, rain gardens, cistern overflow, elevated foundations and protected septic.
- **Drought:** demand reduction, native planting, greywater for subsurface irrigation, trigger levels and a separate fire reserve.
- **Power/communications:** shared solar/battery, islanding, radio, printed contacts and medical plans.
- **Community capacity:** shared lodge/tools/water/power, redundant skills, refuge, governance and a reserve fund.
- **Not autarky:** the hamlet still needs the fire service, ambulance, grid/backup, road access and outside help.

## Water

`/design-lab/water/` separates:

- **Rainwater:** catchment × rainfall × efficiency; first flush, filtration, storage, freeze protection, overflow and potable treatment/testing.
- **Greywater:** showers/sinks/laundry to subsurface irrigation or permitted treatment; no potable connection, no edible-crop contact, health-unit review.
- **Blackwater:** septic or permitted alternative; Ontario Building Code Part 8, siting, separation distances, maintenance and flood protection.
- **Fire reserve:** a dedicated, tested volume with a fire-service connection — not the daily cistern's last litre.
- **Drought/flood operations:** trigger levels, separate fire reserve, overflow and water-quality testing.

The page includes an illustrative calculator:

`harvest = roof area × rainfall × capture efficiency`

`usable storage days = (storage − fire reserve) ÷ daily demand`

It deliberately does not size a real system.

## Current model status

All six selected homes now carry a `containers-hamlet-water/v1` intent with a
conceptual metal-roof catchment, required gutters/first flush, an unsized cistern
with no resolved location, non-potable treatment, and a separate but unverified
fire reserve. `fire.water_access` remains false. This is a prompt/visual layer,
not a sized system. See [`water-fire-services.md`](water-fire-services.md).

## Validation

| Check | Result |
| --- | --- |
| `node tools/build.mjs --check` | 205 generated files current |
| `node tools/check.mjs` | 289 passed, 0 failed |
| `node tools/check-design-lab.mjs` | 2,237 passed, 0 failed |
| `node tools/browser-check.mjs` | 107 passed, 0 failed |
| `node tools/design-lab-check.mjs` | 171 passed, 0 failed |
| Initial view | 259 KB / 64 KB compressed |
| Whole site | 5220 KB |

## Screenshots

- [Community resilience](screenshots/phase-1.3-envelope-vegetation/resilience-guide.jpg)
- [Water cycle](screenshots/phase-1.3-envelope-vegetation/water-guide.jpg)

**Do not merge automatically.**

## The lodge as winter refuge

`data/lodge.json` (`refuge`, `chimney`) and `tools/lib/refuge.mjs` describe the lodge as a warm place for all 12 residents when the power fails in deep cold. The plan is on the lodge page, and the steps for emptying the homes' water pipes are on the winter heating plan page.

- **Heat:** a wood stove in the hall, sized for 18 °C inside at −25 °C outside. It needs no electricity. The lodge walls and roofs are drawn thicker so the stove can be small.
- **Power:** 30 kWh of batteries in two cabinets of 15 kWh, the lodge's own panels, and an outside socket for a portable generator (not drawn).
- **Beds:** 12 in the hall, about 6 m² of floor for each person. [UNHCR's cold-climate planning figure](https://emergency.unhcr.org/print/pdf/node/538) is 4.5 to 5.5 m². This is not a Canadian standard; none was found.
- **Chimney:** at least 0.9 m above the roof and 0.6 m above anything within 3 m, as in the [chimney rule in the Vancouver building by-law](https://www.bcpublications.ca/civix/document/id/vbbl2014/vbbl2014/ep001029.21). Check the Ontario code and CSA B365.
- **Stove clearance:** 1.2 m to beds and furniture is a project choice. The stove maker's figure and the code decide.

`tools/check-heat-pump.mjs` checks bed count, spacing, room doors, the way out, stove clearance, chimney height, batteries and heat need.

Not designed: approval for sleeping in the hall, fire alarm and separation, stove guard, wall shield and outside air, the wood store outside, generator storage, water supply without power, storage for tables, and the drain levers in the homes.
