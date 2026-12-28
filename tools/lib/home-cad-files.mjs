/*
 * The CAD download for one home: an IFC building model, one DXF plan per
 * floor and a short read-me, together in a ZIP file.
 *
 * Code licence: AGPL-3.0-or-later. Generated files: CC BY-SA 4.0.
 */
import { homeElements } from './home-cad.mjs';
import { toIFC } from './ifc.mjs';
import { LAYERS, toDXF } from './dxf.mjs';
import { toZip } from './zip.mjs';

const WARNING = 'Concept only. Not for construction. Structure, foundations, connections, stairs, fire and moisture control have not been designed or checked.';

export function homeCadFiles(concept, { slug, title }) {
  const home = homeElements(concept);
  const flights = home.elements.filter((e) => e.cls === 'IfcStairFlight' && !e.external);
  const stair = home.stairRise && !home.stairRise.fixed ? { drawn_m: home.stairRise.drawn, needed_m: home.stairRise.needed, riser_mm: Math.round(Math.max(...flights.map((e) => e.attrs.riser)) * 1000), tread_mm: Math.round(Math.min(...flights.map((e) => e.attrs.tread)) * 1000) } : null;
  const files = [[`${slug}.ifc`, toIFC(home, { title, warning: WARNING, file: `${slug}.ifc` })]];
  home.storeys.forEach((s) => files.push([`${slug}-${s.name.toLowerCase().replace(/ /g, '-')}.dxf`, toDXF(home, s.storey, { title, floor: s.name, notes: ['Concept only. Not for construction. Door swings are assumed.', 'CC BY-SA 4.0, Containers Hamlet contributors.'] })]));
  const about = [
    title, '',
    WARNING, '',
    'FILES',
    `${slug}.ifc: 3D building model (IFC4, metres). For FreeCAD, Blender with the Bonsai add-on, and most building design programs.`,
    ...home.storeys.map((s, i) => `${files[i + 1][0]}: plan of the ${s.name.toLowerCase()} (DXF release 12, millimetres). For LibreCAD, QCAD and most CAD programs.`),
    '',
    'GOOD TO KNOW',
    'Plans are cut 1.2 m above the floor. Up is project north, not true north on the hamlet map.',
    'Walls follow the recorded layers. The inner 66 mm stands for the lining and the steel corrugation, which are not detailed.',
    'Roof framing, floor frames, bearings and pile depth are not designed. They appear as simple shapes or not at all.',
    'Door swings, the height of inside doors, window frames, posts, legs, handrails and pile positions are illustrative.',
    ...(stair ? [`The inside stair is too steep to build: steps rise ${stair.riser_mm} mm with treads of only ${stair.tread_mm} mm. It needs a redesign.`] : []),
    '',
    'DXF LAYERS',
    ...Object.entries(LAYERS).map(([k, l]) => `${k}: ${l[2]}`),
    '',
    'LICENCE',
    'CC BY-SA 4.0. Credit: Containers Hamlet contributors. https://creativecommons.org/licenses/by-sa/4.0/',
    'Made from data/design-lab.json at https://github.com/mgifford/Containers-Hamlet/', ''
  ].join('\r\n');
  files.push(['READ-ME.txt', about]);
  return { slug, files, zip: toZip(files), zipName: `${slug}-cad.zip`, stair };
}
