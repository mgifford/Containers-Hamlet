// Check the v2 image-description set against the design model.
// Code: MIT. Generated content: CC BY-SA 4.0.
import { readFileSync } from 'node:fs';
import { validateImageDescriptions, imageDescriptionSummary } from './lib/image-descriptions.mjs';

const read = (p) => readFileSync(p, 'utf8');
const data = JSON.parse(read('data/image-descriptions.json'));
const designLab = JSON.parse(read('data/design-lab.json'));
const siteData = JSON.parse(read('data/site.json'));
const designs = designLab.concepts.filter((c) => c.role === 'hamlet-selected');
const patterns = JSON.parse(read('data/patterns/patterns.json')).patterns;

let failed = 0;
const ok = (condition, label) => {
  if (condition) console.log('ok   ' + label);
  else { failed += 1; console.log('FAIL ' + label); }
};

const result = validateImageDescriptions(data, designs, siteData, {
  patterns,
  checkFile: (rel) => {
    try { read(rel); return true; } catch { return false; }
  }
});

console.log('Image descriptions: ' + result.summary.images + ' images across ' + result.summary.designs + ' designs');
console.log('  ' + result.summary.ready + ' ready, ' + result.summary.blocked + ' blocked, ' + result.summary.services + ' service placements, ' + result.summary.conceptual + ' conceptual, ' + result.summary.excluded + ' exclusions');
for (const error of result.errors) console.log('  error: ' + error);
for (const warning of result.warnings) console.log('  warning: ' + warning);
for (const item of result.unresolved) console.log('  unresolved: ' + item.message);

ok(result.ok, 'image descriptions validate against the model');
ok(result.summary.images === 17, 'six homes have twelve hero images and Woodland Cottage has five detail shots');
ok(result.summary.ready === 17 && result.summary.blocked === 0, 'all seventeen descriptions are ready to use');
ok(!result.unresolved.some((u) => /opening-room-mismatch/.test(u.code)), 'no image claims a window or door in the wrong room');
const wrongRoom = JSON.parse(JSON.stringify(designLab.concepts));
const wrongHome = wrongRoom.find((c) => c.id === 'hamlet-offset-stack');
const farOpening = wrongHome.modules[0].openings.find((o) => o.face === 'east').id;
wrongHome.interior.rooms.forEach((r) => { r.openingIds = (r.openingIds || []).filter((o) => o !== farOpening); });
wrongHome.interior.rooms.find((r) => r.id === 'b-kitchen').openingIds.push(farOpening);
const wrongResult = validateImageDescriptions(data, wrongRoom.filter((c) => c.role === 'hamlet-selected'), siteData, { patterns, checkFile: () => true });
ok(wrongResult.errors.some((e) => e.indexOf(farOpening) >= 0 && /is claimed by/.test(e)), 'a door claimed by the wrong room is reported rather than hidden');
const heldBack = JSON.parse(JSON.stringify(data));
const held = heldBack.designs['hamlet-offset-stack'].images[0];
held.status = 'blocked-pending-reconciliation'; held.defaultSet = false; held.blockedBy = ['test']; delete held.generation;
ok(validateImageDescriptions(heldBack, designs, siteData, { patterns, checkFile: () => true }).unresolved.some((u) => /blocked-image/.test(u.code)), 'a blocked description is listed as unresolved');
ok(result.summary.conceptual > 0 && result.summary.excluded > 0, 'conceptual service placements and exclusions are recorded');

const rows = imageDescriptionSummary(data);
ok(rows.filter((r) => r.view === 'exterior-three-quarter').length === 6, 'one exterior hero per home');
ok(rows.filter((r) => r.view === 'interior').length === 6, 'one interior hero per home');
ok(rows.filter((r) => r.view === 'detail').length === 5, 'five Woodland Cottage detail shots');
ok(rows.every((r) => r.mustShow > 0 && r.mustNotShow > 0), 'every image has must-show and must-not-show items');
ok(rows.filter((r) => r.status === 'blocked-pending-reconciliation').every((r) => /interior/.test(r.view)), 'only interior descriptions are blocked');

const ready = data.designs ? Object.values(data.designs).flatMap((d) => d.images).filter((i) => i.status === 'ready') : [];
const blocked = data.designs ? Object.values(data.designs).flatMap((d) => d.images).filter((i) => i.status === 'blocked-pending-reconciliation') : [];
ok(ready.every((i) => i.generation && i.generation.prompt && i.generation.negativePrompt && i.generation.reference), 'every ready image has a generation prompt, negative prompt and reference');
ok(blocked.every((i) => !i.generation), 'blocked images do not carry a generation prompt');
ok(ready.every((i) => /No people, no text, no watermark\.$/.test(i.generation.prompt.trim())), 'every generation prompt ends with the no-people, no-text, no-watermark constraint');
const woodlandExt = ready.find((i) => i.id === 'woodland-cottage-exterior-hero');
ok(/no dormer/i.test(woodlandExt.generation.prompt) && /helical-pile/i.test(woodlandExt.generation.prompt) && /not a waterfront/i.test(woodlandExt.generation.prompt), 'Woodland exterior prompt carries the observed dormer, foundation and waterfront guards');
const fire = ready.find((i) => i.id === 'woodland-cottage-fire-edge');
ok(/lower third/i.test(fire.generation.prompt) && /fine stainless-mesh/i.test(fire.generation.prompt), 'fire-edge prompt keeps the ground plane and specifies a fine-mesh vent');
const water = ready.find((i) => i.id === 'woodland-cottage-water-edge');
ok(/first-flush chamber/i.test(water.generation.prompt), 'water-edge prompt describes the first-flush device visually');
const core = ready.find((i) => i.id === 'woodland-cottage-service-core');
ok(/no chimney, no flue/i.test(core.generation.prompt), 'service-core prompt states no chimney or flue in the positive text');
ok(ready.filter((i) => /interior-hero$/.test(i.id)).every((i) => i.interior.provenance === 'authored' && /Show only these modeled rooms, doors and fixtures/.test(i.generation.prompt)), 'interior prompts follow the authored plan and add nothing to it');
ok(Object.values(data.designs).every((d) => d.envelope && d.envelope.addedExterior_mm === 205 && d.envelope.modules.every((m) => m.finished_m[0] > m.nominal_m[0])), 'every design records the 205 mm envelope and finished module dimensions');
const env = ready.find((i) => i.id === 'woodland-cottage-envelope-reveal');
ok(!!env && env.generation && env.generation.reference === 'section.svg', 'Woodland has an envelope-reveal detail tied to the wall section');
ok(!!env && env.mustShow.some((x) => /150 mm mineral wool/i.test(x.item)) && env.mustShow.some((x) => /205 mm/i.test(x.item)), 'envelope-reveal records the insulation and the added wall thickness');
ok(ready.filter((i) => i.view === 'exterior-three-quarter').every((i) => /finished|205 mm/i.test(i.generation.prompt)), 'exterior prompts describe the finished envelope, not only the container');

const defaults = data.patternDefaults || {};
ok([112, 127, 159, 163, 180].every((n) => (defaults.primary || []).includes(n)), 'the default set is organized around Entrance Transition, Intimacy Gradient, Light on Two Sides, Outdoor Room and Window Place');
ok(ready.every((i) => i.patternCue && i.patternRole), 'every ready image has a pattern cue and a pattern role');
ok(ready.filter((i) => i.patternRole === 'primary').every((i) => (i.patterns || []).some((n) => (defaults.primary || []).includes(n))), 'every primary image names at least one primary pattern');
ok([112, 127, 159, 163, 180].every((n) => (defaults.coverage[String(n)] || []).filter((id) => ready.some((i) => i.id === id)).length >= 3), 'each primary pattern is covered by at least three ready images');
const serviceCore = ready.find((i) => i.id === 'woodland-cottage-service-core');
ok(serviceCore && serviceCore.patternRole === 'supporting' && serviceCore.patterns.length === 0 && serviceCore.defaultSet === false, 'the service-core detail is explicitly supporting and outside the pattern-led default set');
ok(ready.filter((i) => i.defaultSet).length === 16, 'the pattern-led default set has sixteen ready images');

if (failed) {
  console.error('\n' + failed + ' image-description checks failed.');
  process.exit(1);
}
console.log('\nAll image-description checks passed.');
