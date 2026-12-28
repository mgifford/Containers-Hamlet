/*
 * A small IFC4 writer for the six homes. It writes named building elements
 * with extruded shapes, material layers, openings, rooms and properties.
 * No dependency, no clock and no random ids: the same design always gives the
 * same file. Concept models only.
 *
 * Code licence: AGPL-3.0-or-later. Generated models: CC BY-SA 4.0.
 */
import { createHash } from 'node:crypto';
import { WORLD, toLocal } from './home-cad.mjs';

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
export function guid(key) {
  let v = BigInt('0x' + createHash('sha256').update(key).digest('hex').slice(0, 32)), s = '';
  for (let i = 0; i < 22; i++) { s = DIGITS[Number(v & 63n)] + s; v >>= 6n; }
  return s;
}
const real = (v) => { const r = String(Math.round(v * 1e6) / 1e6 || 0); return /[.e]/.test(r) ? (r.includes('e') ? '0.' : r) : r + '.'; };
const mm = (v) => real(Math.round(v * 1e4) / 1e4);
const text = (s) => (s == null ? '$' : `'${[...String(s)].map((c) => { const n = c.codePointAt(0); return c === "'" ? "''" : c === '\\' ? '\\\\' : n < 32 || n > 126 ? `\\X2\\${n.toString(16).toUpperCase().padStart(4, '0')}\\X0\\` : c; }).join('')}'`);
const list = (a) => `(${a.join(',')})`;

export function toIFC({ design, elements, storeys }, meta) {
  const lines = [], seen = new Map();
  const put = (s) => { lines.push(s); return `#${lines.length}`; };
  /* Shared points, directions and materials are written once. */
  const one = (s) => { if (!seen.has(s)) seen.set(s, put(s)); return seen.get(s); };
  const id = (k) => text(guid(`containers-hamlet/${design.id}/${k}`));
  const point = (p) => one(`IFCCARTESIANPOINT(${list(p.map(mm))})`);
  const dir = (v) => one(`IFCDIRECTION(${list(v.map(real))})`);
  const axes = (o, z, x) => one(`IFCAXIS2PLACEMENT3D(${point(o)},${z ? dir(z) : '$'},${x ? dir(x) : '$'})`);
  const placement = (parent, f) => put(`IFCLOCALPLACEMENT(${parent || '$'},${axes(f.o, Math.abs(f.a) > 1e-9 ? [0, 0, 1] : null, Math.abs(f.a) > 1e-9 ? [Math.cos(f.a), Math.sin(f.a), 0] : null)})`);
  const relative = (parent, f) => ({ o: toLocal(parent, f.o), a: f.a - parent.a });

  const metre = put('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)'), units = put(`IFCUNITASSIGNMENT(${list([metre, put('IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)'), put('IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)'), put('IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)'), put('IFCSIUNIT(*,.THERMODYNAMICTEMPERATUREUNIT.,$,.KELVIN.)')])})`);
  const context = put(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${axes([0, 0, 0])},$)`);
  const body = put(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,${context},$,.MODEL_VIEW.,$)`);
  const axis = put(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Axis','Model',*,*,*,*,${context},$,.GRAPH_VIEW.,$)`);
  const project = put(`IFCPROJECT(${id('project')},$,${text('Containers Hamlet: ' + meta.title)},${text(meta.warning)},$,$,'Concept',(${context}),${units})`);
  const sitePlace = placement(null, WORLD), site = put(`IFCSITE(${id('site')},$,'Fictional site',${text('Project north. The home is turned when it is placed on the hamlet map.')},$,${sitePlace},$,$,.ELEMENT.,$,$,$,$,$)`);
  const buildingPlace = placement(sitePlace, WORLD), building = put(`IFCBUILDING(${id('building')},$,${text(meta.title)},${text(design.description)},$,${buildingPlace},$,$,.ELEMENT.,$,$,$)`);
  const levels = storeys.map((s) => { const frame = { o: [0, 0, s.elevation], a: 0 }, place = placement(buildingPlace, frame); return { ...s, frame, place, ref: put(`IFCBUILDINGSTOREY(${id('storey-' + s.storey)},$,${text(s.name)},$,$,${place},$,$,.ELEMENT.,${mm(s.elevation)})`), parts: [], rooms: [] }; });
  put(`IFCRELAGGREGATES(${id('rel-project')},$,$,$,${project},(${site}))`);
  put(`IFCRELAGGREGATES(${id('rel-site')},$,$,$,${site},(${building}))`);
  put(`IFCRELAGGREGATES(${id('rel-building')},$,$,$,${building},${list(levels.map((l) => l.ref))})`);

  const curve = (q) => { const p = q.map(point); return one(`IFCPOLYLINE(${list([...p, p[0]])})`); };
  const style = (hex) => {
    const rgb = [1, 3, 5].map((i) => real(Math.round(parseInt(hex.slice(i, i + 2), 16) / 2.55) / 100)), clear = hex === '#a9d3dc' ? 0.6 : 0;
    return one(`IFCSURFACESTYLE(${text(hex)},.BOTH.,(${one(`IFCSURFACESTYLERENDERING(${one(`IFCCOLOURRGB($,${rgb.join(',')})`)},${real(clear)},$,$,$,$,$,$,.NOTDEFINED.)`)}))`);
  };
  const solid = (it) => {
    const outer = curve(it.profile);
    const prof = one(it.holes && it.holes.length ? `IFCARBITRARYPROFILEDEFWITHVOIDS(.AREA.,$,${outer},${list(it.holes.map(curve))})` : `IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${outer})`);
    const s = put(`IFCEXTRUDEDAREASOLID(${prof},${axes(it.o, it.z, it.x)},${dir([0, 0, 1])},${mm(it.depth)})`);
    if (it.colour) put(`IFCSTYLEDITEM(${s},(${style(it.colour)}),$)`);
    return s;
  };
  const shape = (items, extra = []) => put(`IFCPRODUCTDEFINITIONSHAPE($,$,${list([...extra, put(`IFCSHAPEREPRESENTATION(${body},'Body','SweptSolid',${list(items.map(solid))})`)])})`);
  const material = (name) => one(`IFCMATERIAL(${text(name)},$,$)`);
  /* A layer may belong to one set only, so layers are shared through their set and not by themselves. */
  const sets = new Map();
  const layerSet = (layers) => { const key = JSON.stringify(layers); if (!sets.has(key)) sets.set(key, put(`IFCMATERIALLAYERSET(${list(layers.map((l) => put(`IFCMATERIALLAYER(${material(l.material)},${real(l.thickness_mm / 1000)},${l.role === 'rainscreen' ? '.T.' : '.F.'},${text(l.role)},$,$,$)`)))},$,$)`)); return sets.get(key); };
  const groups = new Map(), assign = (def, el) => groups.set(def, [...(groups.get(def) || []), el]);
  const psets = new Map();
  const properties = (name, values, el) => {
    const props = values.filter((v) => v[2] != null).map(([n, type, v]) => one(`IFCPROPERTYSINGLEVALUE(${text(n)},$,${type}(${v}),$)`));
    if (!props.length) return;
    const sig = name + props.join();
    if (!psets.has(sig)) psets.set(sig, { ref: put(`IFCPROPERTYSET(${id('pset-' + psets.size)},$,${text(name)},$,${list(props)})`), els: [] });
    psets.get(sig).els.push(el);
  };
  const enumOf = (v) => `.${v || 'NOTDEFINED'}.`;
  const common = (cls, el, o) => {
    const set = { IfcWall: 'Pset_WallCommon', IfcSlab: 'Pset_SlabCommon', IfcDoor: 'Pset_DoorCommon', IfcWindow: 'Pset_WindowCommon', IfcCovering: 'Pset_CoveringCommon', IfcCurtainWall: 'Pset_CurtainWallCommon' }[cls];
    if (set) properties(set, [['IsExternal', 'IFCBOOLEAN', o.external == null ? null : o.external ? '.T.' : '.F.'], ['ThermalTransmittance', 'IFCTHERMALTRANSMITTANCEMEASURE', o.uValue == null ? null : real(o.uValue)], ['PitchAngle', 'IFCPLANEANGLEMEASURE', cls === 'IfcSlab' && o.pitch ? real(o.pitch * Math.PI / 180) : null]], el);
    if (o.note) properties('ContainersHamlet_Notes', [['Note', 'IFCTEXT', text(o.note)]], el);
  };

  elements.forEach((e) => {
    const level = levels.find((l) => l.storey === e.storey) || levels[0], frame = relative(level.frame, e.frame), place = placement(level.place, frame);
    const extra = e.cls === 'IfcWall' && e.length ? [put(`IFCSHAPEREPRESENTATION(${axis},'Axis','Curve2D',(${one(`IFCPOLYLINE((${point([0, 0])},${point([e.length, 0])}))`)}))`)] : [];
    const rep = shape(e.items, extra), a = e.attrs, head = `${id(e.id)},$,${text(e.name)},${text(e.note)},$,${place},${rep}`, tag = text(e.id);
    let ref;
    if (e.cls === 'IfcSpace') {
      ref = put(`IFCSPACE(${id(e.id)},$,${text(e.id.replace(/^room-/, ''))},$,$,${place},${rep},${text(e.name)},.ELEMENT.,.INTERNAL.,$)`);
      level.rooms.push(ref);
      const q = put(`IFCELEMENTQUANTITY(${id('qto-' + e.id)},$,'Qto_SpaceBaseQuantities',$,$,(${put(`IFCQUANTITYAREA('GrossFloorArea','Measured to the middle of partitions',$,${mm(e.area)},$)`)},${put(`IFCQUANTITYLENGTH('Height',$,$,${mm(e.height)},$)`)}))`);
      put(`IFCRELDEFINESBYPROPERTIES(${id('rel-qto-' + e.id)},$,$,$,(${ref}),${q})`);
      return;
    }
    if (e.cls === 'IfcStairFlight') ref = put(`IFCSTAIRFLIGHT(${head},${tag},${a.risers},${a.risers - 1},${mm(a.riser)},${mm(a.tread)},${enumOf(a.predefined)})`);
    else if (e.cls === 'IfcPile') ref = put(`IFCPILE(${head},${tag},${enumOf(a.predefined)},$)`);
    else ref = put(`${e.cls.toUpperCase()}(${head},${tag},${enumOf(a.predefined)})`);
    level.parts.push(ref);
    common(e.cls, ref, e);
    if (e.layers) {
      const set = layerSet(e.layers);
      assign(e.length ? one(`IFCMATERIALLAYERSETUSAGE(${set},.AXIS2.,.POSITIVE.,0.,$)`) : set, ref);
    } else if (e.material) assign(material(e.material), ref);
    e.openings.forEach((o) => {
      const op = placement(place, o.frame), hole = put(`IFCOPENINGELEMENT(${id('opening-' + o.id)},$,${text(o.name + ', opening')},$,$,${op},${shape(o.items)},$,.OPENING.)`);
      put(`IFCRELVOIDSELEMENT(${id('voids-' + o.id)},$,$,$,${ref},${hole})`);
      const f = o.fill;
      if (!f) return;
      const h = `${id(f.id)},$,${text(f.name)},${text(f.note)},$,${placement(op, WORLD)},${shape(f.items)},${text(f.id)},${mm(f.height)},${mm(f.width)}`;
      const el = put(f.cls === 'IfcWindow' ? `IFCWINDOW(${h},.WINDOW.,.SINGLE_PANEL.,$)` : `IFCDOOR(${h},.DOOR.,${f.type === 'sliding-door' ? '.SLIDING_TO_LEFT.' : '.SINGLE_SWING_LEFT.'},$)`);
      put(`IFCRELFILLSELEMENT(${id('fills-' + o.id)},$,$,$,${hole},${el})`);
      level.parts.push(el);
      common(f.cls, el, f);
    });
  });

  levels.forEach((l) => {
    if (l.rooms.length) put(`IFCRELAGGREGATES(${id('rel-rooms-' + l.storey)},$,$,$,${l.ref},${list(l.rooms)})`);
    if (l.parts.length) put(`IFCRELCONTAINEDINSPATIALSTRUCTURE(${id('rel-parts-' + l.storey)},$,$,$,${list(l.parts)},${l.ref})`);
  });
  let k = 0;
  groups.forEach((els, def) => put(`IFCRELASSOCIATESMATERIAL(${id('rel-material-' + k++)},$,$,$,${list(els)},${def})`));
  properties('ContainersHamlet_Concept', [['Status', 'IFCLABEL', text('Concept only. Not for construction.')], ['NotDesigned', 'IFCTEXT', text(meta.warning)], ['Licence', 'IFCLABEL', text('CC BY-SA 4.0, Containers Hamlet contributors')], ['Source', 'IFCLABEL', text(`data/design-lab.json, ${design.id}`)]], building);
  [...psets.values()].forEach((p, i) => put(`IFCRELDEFINESBYPROPERTIES(${id('rel-pset-' + i)},$,$,$,${list(p.els)},${p.ref})`));

  /* The date is fixed so that a rebuild gives the same file. */
  return `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [DesignTransferView]','Concept only. CC BY-SA 4.0, Containers Hamlet contributors.'),'2;1');\nFILE_NAME(${text(meta.file)},'2026-01-01T00:00:00',('Containers Hamlet contributors'),(''),'Containers Hamlet ifc.mjs','Containers Hamlet','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${lines.map((l, i) => `#${i + 1}=${l};`).join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`;
}
