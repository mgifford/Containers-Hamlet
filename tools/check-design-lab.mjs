#!/usr/bin/env node
// Static and schema checks for the Container Home Design Lab.
// Usage: node tools/check-design-lab.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { compactSvg } from './lib/svg-compact.mjs';
import { fromCabinA, toCabinAProposal } from './lib/design-adapter.mjs';

const require = createRequire(import.meta.url);
const Schema = require('../site/js/design-schema.js');
const Model = require('../site/js/design-model.js');
const Energy = require('../site/js/design-energy.js');
const Illustration = require('../site/js/design-illustration.js');
const Interior = require('../site/js/design-interior.js');
const Thermal = require('../site/js/design-thermal.js');
const { atOpening } = await import('./lib/home-portrait.mjs');
const { validatePatterns, validateSiteElements, validateExtensions, VERIFIED_TITLES } = require('./lib/patterns.mjs');
const { validateScenarios } = require('./lib/scenarios.mjs');
const { validateDesignAnnotations } = require('./lib/design-annotations.mjs');
const { validateEvaluation } = require('./lib/evaluation.mjs');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(ROOT, p));
let passes = 0, failures = 0;
function ok(cond, msg) { if (cond) { passes++; console.log('  ok   ' + msg); } else { failures++; console.log('  FAIL ' + msg); } }
const section = (t) => console.log('\n' + t);
const near = (a, b, t = 0.01) => Math.abs(a - b) <= t;
const clone = (v) => JSON.parse(JSON.stringify(v));

section('Concept data and architectural families');
const data = JSON.parse(read('data/design-lab.json'));
ok(data.concepts.length === 16, 'sixteen concepts are present: nine legacy, six selected residences and the common lodge');
const hamlet = data.concepts.filter((c) => c.role === 'hamlet-selected');
ok(hamlet.length === 6, 'exactly six concepts are hamlet-selected');
ok(hamlet.filter((c) => c.levels.length === 1).length === 3 && hamlet.filter((c) => c.levels.length === 2).length === 3, 'the six selected residences include three single-storey and three two-storey homes');
ok(data.concepts.filter((c) => c.role === 'legacy-concept').length === 9, 'the nine original concepts are preserved as legacy concepts');
ok(!data.concepts.some((c) => c.role === 'archive-experimental'), 'no separate experimental archive duplicates the selected homes');
ok(data.concepts.filter((c) => c.role === 'common-lodge').length === 1, 'the common lodge keeps its own role');
ok(data.concepts.filter((c) => c.editable).length === 9, 'nine concepts are editable: six selected homes and three legacy presets');
ok(data.concepts.every((c) => c.schema === Schema.SCHEMA), 'every concept uses the versioned v2 schema');
ok(data.concepts.every((c) => c.levels.length <= 2 && c.maxOccupiedStoreys <= 2), 'no residence exceeds two occupied storeys');
for (const c of data.concepts) {
  const v = Schema.validateSchema(c);
  const a = Model.assess(c);
  ok(v.ok, `${c.id}: schema validates${v.errors.length ? ': ' + v.errors.map((e) => e.message).join('; ') : ''}`);
  ok(a.ok, `${c.id}: no invalid data or geometry${a.invalid.map((i) => i.message).join('; ')}`);
  ok(c.modules.every((m) => Number.isInteger(m.storey) && typeof m.elevation_m === 'number' && m.support && m.support.references), `${c.id}: every module has storey, elevation and support intent`);
  ok(Array.isArray(c.levels) && c.levels.length >= 1 && c.levels.every((l) => typeof l.elevation_m === 'number'), `${c.id}: explicit levels and elevations are present`);
  ok(c.review && Schema.REVIEW_STATUSES.indexOf(c.review.structural) >= 0 && c.access && c.roof_form, `${c.id}: review register, accessibility record and roof form are present`);
  ok(Array.isArray(c.trellises), `${c.id}: trellis array is present`);
  ok(!JSON.stringify(c).match(/https?:\/\//), `${c.id}: concept data has no remote references`);
}
const legacyGroups = ['One container', 'Two containers', 'Three containers'];
ok(legacyGroups.every((g) => data.concepts.filter((c) => c.role === 'legacy-concept' && c.group === g).length === 3), 'the archive still has three concepts in each original module-count group');
const features = hamlet.map((c) => Model.architectureFeatures(c));
const primary = features.map((f) => [f.storeys, f.arrangement, f.footprint_type, f.roof_type, f.entrance_orientation, f.circulation_type].join('|'));
ok(new Set(primary).size === 6, 'the six residences differ in every primary architectural feature set');
ok(new Set(features.map((f) => f.roof_type)).size >= 5, 'at least five distinct roof forms are represented across the six homes');
ok(features.filter((f) => f.storeys === 1).length === 3 && features.filter((f) => f.storeys === 2).length === 3, 'the selected set includes three single-storey and three two-storey homes');
const similar = Model.findSimilarHomes(hamlet, 0.8);
ok(similar.length === 0, 'no pair of hamlet residences is above the 0.8 similarity heuristic');
ok(Model.architecturalSimilarity(hamlet[0], hamlet[0]).score === 1, 'a home is identical to itself under the diversity measure');

section('Versioned vertical geometry and migration');
const base = data.concepts.find((c) => c.id === 'woodland-retreat'); /* one 40-ft module, so stacking tests start from the simplest case */
const stacked = clone(base);
const upper = clone(base.modules[0]);
upper.id = 'm2';
upper.storey = 1;
upper.elevation_m = Model.moduleTop(base.modules[0]) + Schema.INTER_STOREY_FLOOR_M;
upper.position_m = [0, 0];
upper.support = { type: 'module', references: ['m1'], verified: false, note: 'Concept bearing intent.' };
upper.openings = upper.openings.map((o, i) => Object.assign({}, o, { id: 'm2-o' + (i + 1) }));
upper.zones = upper.zones.map((z, i) => Object.assign({}, z, { id: 'm2-z' + (i + 1) }));
stacked.modules.push(upper);
stacked.id = 'stack-test';
if (stacked.architecture) { delete stacked.architecture.arrangement; delete stacked.architecture.footprint_type; }
const stackDesign = Schema.canonicalize(stacked);
ok(Schema.validateSchema(stackDesign).ok && Model.assess(stackDesign).ok, 'a valid two-storey stacked design validates');
ok(stackDesign.levels.length === 2 && stackDesign.levels[1].storey === 1, 'the stacked design has two explicit levels');
const stackSupport = Model.supportAnalysis(stackDesign);
ok(stackSupport.rows.find((r) => r.module === 'm2').support_fraction === 1, 'an aligned stack reports full geometric bearing overlap');
const stackMetrics = Model.metrics(stackDesign);
ok(near(stackMetrics.grossFloorArea_m2, 59.45, 0.2) && near(stackMetrics.groundCoverage_m2, 29.72, 0.2), 'gross floor area counts both storeys while ground coverage counts the projected footprint');
ok(stackMetrics.buildingHeight_m > Model.moduleTop(stackDesign.modules[1]), 'the building height includes the roof above the upper module');

const offset = clone(stackDesign);
offset.modules[1].position_m = [2.5, 0];
const offsetDesign = Schema.canonicalize(offset);
const offsetSupport = Model.supportAnalysis(offsetDesign).rows.find((r) => r.module === 'm2');
ok(offsetSupport.support_fraction < 1 && offsetSupport.support_fraction > 0, 'an offset upper module reports partial geometric support');
ok(Model.assess(offsetDesign).items.some((i) => i.code === 'partial-support'), 'an offset upper module produces an explicit partial-support review prompt');
ok(!Model.assess(offsetDesign).items.some((i) => i.code === 'unsupported-upper'), 'a partially supported module is not mislabelled as having no support');

const perpendicular = clone(stackDesign);
perpendicular.modules[1].rotation_deg = 90;
const perpendicularDesign = Schema.canonicalize(perpendicular);
ok(Model.architectureFeatures(perpendicularDesign).arrangement === 'perpendicular-stack', 'a perpendicular upper module is recognised as a cross-stack');
const perpendicularSupport = Model.supportAnalysis(perpendicularDesign).rows.find((r) => r.module === 'm2');
ok(perpendicularSupport.support_fraction < 0.5 && Model.assess(perpendicularDesign).items.some((i) => i.code === 'partial-support'), 'a cross-stack reports its small bearing overlap and requires review');

const collision = clone(stackDesign);
collision.modules[1].elevation_m = collision.modules[0].elevation_m;
const collisionDesign = Schema.canonicalize(collision);
ok(Model.assess(collisionDesign).items.some((i) => i.code === 'module-collision-3d'), 'two modules on the same elevation are a three-dimensional collision');
const samePlanDifferentLevel = Model.assess(stackDesign).items.some((i) => i.code === 'module-overlap-in-plan');
ok(samePlanDifferentLevel && Model.assess(stackDesign).ok, 'plan overlap at different elevations is a review prompt, not an invalid collision');

const noElevation = clone(base);
delete noElevation.modules[0].elevation_m;
ok(!Schema.validateSchema(noElevation).ok, 'a module without an explicit elevation is rejected');
const noStorey = clone(base);
delete noStorey.modules[0].storey;
ok(!Schema.validateSchema(noStorey).ok, 'a module without a storey is rejected');
const badRotation = clone(base);
badRotation.modules[0].rotation_deg = 400;
ok(!Schema.validateSchema(badRotation).ok, 'an invalid rotation is rejected');
const brokenSupport = clone(stackDesign);
brokenSupport.modules[1].support.references = ['missing-module'];
ok(!Schema.validateSchema(brokenSupport).ok, 'a broken support reference is rejected');
const selfSupport = clone(stackDesign);
selfSupport.modules[1].support.references = ['m2'];
ok(!Schema.validateSchema(selfSupport).ok, 'a module cannot support itself');
const verifiedClaim = clone(stackDesign);
verifiedClaim.modules[1].support.verified = true;
ok(!Schema.validateSchema(verifiedClaim).ok, 'verified support is rejected without a documented professional assessment');
const verifiedWithAssessment = clone(stackDesign);
verifiedWithAssessment.modules[1].support.verified = true;
verifiedWithAssessment.modules[1].support.assessment = { reviewer: 'A. Engineer', organisation: 'Example Engineering', date: '2026-11-20', document: 'structural-review-01', scope: 'Bearing and connection review for the concept only' };
ok(Schema.validateSchema(verifiedWithAssessment).ok, 'verified support is accepted with a named, attributable assessment');
const threeStoreys = clone(stackDesign);
const third = clone(stackDesign.modules[1]);
third.id = 'm3';
third.storey = 2;
third.elevation_m = 7.5;
third.support = { type: 'module', references: ['m2'], verified: false, note: '' };
threeStoreys.modules.push(third);
ok(!Schema.validateSchema(threeStoreys).ok, 'a three-storey residence is rejected');
const unsupported = clone(stackDesign);
unsupported.modules[1].position_m = [30, 0];
unsupported.modules[1].support.references = [];
const unsupportedDesign = Schema.canonicalize(unsupported);
ok(Model.assess(unsupportedDesign).items.some((i) => i.code === 'unsupported-upper'), 'an upper module with no module below is reported as unsupported');
ok(Model.assess(unsupportedDesign).items.some((i) => i.code === 'support-not-declared'), 'missing support intent is reported as uncertainty, not guessed');

const v1 = clone(base);
v1.schema = Schema.SCHEMA_V1;
delete v1.levels;
delete v1.maxOccupiedStoreys;
delete v1.review;
delete v1.access;
delete v1.architecture;
v1.modules.forEach((m) => { delete m.storey; delete m.elevation_m; delete m.support; });
const migratedV1 = Schema.migrateV1(v1);
ok(migratedV1.design.schema === Schema.SCHEMA && migratedV1.design.modules[0].storey === 0, 'v1 designs migrate to v2 on storey 0');
ok(Model.assess(migratedV1.design).ok, 'the migrated v1 design has valid geometry');
ok(migratedV1.report.unmapped.length >= 2, 'v1 migration reports what it cannot infer');

section('Geometry, roofs and floor areas');
for (const c of hamlet) {
  const m = Model.metrics(c);
  const rg = Model.roofGeometry(c);
  ok(m.grossFloorArea_m2 >= m.groundCoverage_m2 - 0.1, `${c.id}: gross floor area is not smaller than ground coverage`);
  ok(m.groundCoverage_m2 > 0 && m.buildingHeight_m > 0 && m.roofArea_m2 > 0, `${c.id}: footprint, height and roof area are calculated`);
  ok(near(m.buildingHeight_m, rg.top_m, 0.02), `${c.id}: building height comes from the roof geometry`);
  if (m.storeyCount > 1) ok(m.upperFloorArea_m2 > 0 && m.groundCoverage_m2 < m.grossFloorArea_m2, `${c.id}: stacking adds upper floor area on a smaller ground footprint`);
  const alt = Model.singleStoreyAlternative(c);
  if (alt) {
    const am = Model.metrics(alt);
    ok(am.storeyCount === 1 && near(am.grossFloorArea_m2, m.grossFloorArea_m2, 0.2), `${c.id}: the derived single-storey translation keeps approximate floor area and removes the upper storey`);
    ok(am.groundCoverage_m2 > m.groundCoverage_m2, `${c.id}: the single-storey translation increases ground coverage`);
    ok(Model.assess(alt).ok, `${c.id}: the single-storey translation has valid geometry`);
  }
}
const cottage = data.concepts.find((c) => c.id === 'hamlet-woodland-cottage');
const cottagePlan = Model.renderPlan(cottage, { idPrefix: 'test-plan' });
ok(cottagePlan.includes('L1 @') && / m overall/.test(cottagePlan) && cottagePlan.includes('gable roof'), 'the plan shows module levels, overall dimensions and the roof type');
ok(Model.renderPlan(cottage, { idPrefix: 'test-ground', storey: 0 }) !== Model.renderPlan(cottage, { idPrefix: 'test-ground', storey: 1 }), 'floor-specific plans differ by level');

section('Deterministic views and gallery outputs');
for (const c of data.concepts) {
  const kindList = ['plan', 'plan-ground', 'elevation-south', 'elevation-north', 'elevation-east', 'elevation-west', 'section', 'exploded', 'solar-summer', 'solar-winter', 'exterior', 'cutaway', 'porch', 'winter'];
  for (const kind of kindList) {
    const render = () => kind === 'plan' ? Model.renderPlan(c, { idPrefix: 'concept-' + c.id + '-' + kind })
      : kind === 'plan-ground' ? Model.renderPlan(c, { idPrefix: 'concept-' + c.id + '-' + kind, storey: 0 })
      : kind.indexOf('elevation-') === 0 ? Model.renderElevation(c, { idPrefix: 'concept-' + c.id + '-' + kind, side: kind.split('-')[1] })
      : kind === 'section' ? Model.renderSection(c, { idPrefix: 'concept-' + c.id + '-' + kind })
      : kind === 'exploded' ? Model.renderExploded(c, { idPrefix: 'concept-' + c.id + '-' + kind })
      : kind.indexOf('solar-') === 0 ? Model.renderSolarStudy(c, { idPrefix: 'concept-' + c.id + '-' + kind, season: kind.split('-')[1] })
      : Model.renderAxo(c, { idPrefix: 'concept-' + c.id + '-' + kind, mode: kind === 'cutaway' ? 'cutaway' : undefined, focus: kind === 'porch' ? 'outdoor' : undefined, season: kind === 'winter' ? 'winter' : undefined });
    const svg1 = render(), svg2 = render();
    ok(svg1 === svg2 && svg1.length > 1200, `${c.id} ${kind}: deterministic render`);
    ok(/role="img"/.test(svg1) && /<title id="/.test(svg1) && /<desc id="/.test(svg1) && /CC BY-SA 4\.0/.test(svg1), `${c.id} ${kind}: accessible SVG with licence notice`);
    ok(!/NaN/.test(svg1), `${c.id} ${kind}: no NaN coordinates`);
    ok(!/<script|https?:\/\//i.test(svg1.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '')), `${c.id} ${kind}: no scripts or remote references`);
    ok(!/<[^>]+\bfill="[^"]*"[^>]*\bfill="/.test(svg1), `${c.id} ${kind}: no duplicate XML attributes`);
    ok(exists(`site/design-lab/views/${c.id}-${kind}.svg`), `${c.id} ${kind}: generated file exists`);
    ok(read(`site/design-lab/views/${c.id}-${kind}.svg`) === compactSvg(svg1), `${c.id} ${kind}: committed SVG matches a fresh render`);
  }
  if (c.levels.length > 1) {
    const upperPlan = Model.renderPlan(c, { idPrefix: 't-upper-' + c.id, storey: 1 });
    ok(/outline/.test(upperPlan) && c.modules.filter((m) => m.storey === 0).every((m) => upperPlan.includes(m.id.toUpperCase())), `${c.id}: upper plan keeps the ground floor visible as muted outlines`);
    ok(exists(`site/design-lab/views/${c.id}-plan-upper.svg`), `${c.id}: upper-floor plan file exists`);
  }
  const plan = read(`site/design-lab/views/${c.id}-plan-ground.svg`);
  ok(c.modules.every((m) => plan.includes(m.id.toUpperCase())), `${c.id}: ground plan labels every module, including upper outlines`);
  ok(c.levels.every((l) => Model.renderElevation(c, { idPrefix: 't-level-' + c.id, side: 'south' }).includes(l.name)), `${c.id}: south elevation labels every floor level`);
  ok(c.modules.every((m) => Model.renderElevation(c, { idPrefix: 't-elev-' + c.id, side: 'south' }).includes(m.id)), `${c.id}: south elevation places every module at its elevation`);
  ok(c.modules.every((m) => Model.renderSection(c, { idPrefix: 't-sec-' + c.id }).includes(m.id)), `${c.id}: section places every module`);
  ok(exists(`site/design-lab/data/${c.id}.json`), `${c.id}: downloadable JSON exists`);
  ok(JSON.parse(read(`site/design-lab/data/${c.id}.json`)).id === c.id, `${c.id}: downloaded JSON matches the source`);
}

section('Pattern language library');
const patternData = JSON.parse(read('data/patterns/patterns.json'));
const patternValidation = validatePatterns(patternData);
ok(patternValidation.ok, `pattern catalogue validates${patternValidation.errors.length ? ': ' + patternValidation.errors.join('; ') : ''}`);
ok(patternData.patterns.length >= 15 && patternData.patterns.length <= 20, 'pattern catalogue has a bounded curated set');
ok(patternData.patterns.every((p) => VERIFIED_TITLES[p.number] === p.title), 'every pattern number/title mapping matches the verified source map');
ok(patternData.patterns.every((p) => p.sourceVerified && p.relatedPatterns.length > 0 && p.applicableElements.length > 0), 'every pattern has a verified source, related patterns and applicable elements');
ok(patternData.patterns.every((p) => patternData.patterns.some((q) => q.number !== p.number && q.relatedPatterns.includes(p.number))), 'no catalogue pattern is completely isolated from the relationship graph');
ok(patternData.patterns.every((p) => p.evaluationQuestions.length >= 2 && p.limitations.length >= 1), 'every pattern records questions and limitations');
const extensionValidation = validateExtensions(patternData);
ok(extensionValidation.ok, `energy pattern extensions validate${extensionValidation.errors.length ? ': ' + extensionValidation.errors.join('; ') : ''}`);
ok(patternData.extensions && patternData.extensions.patterns.length === 10, 'ten original energy-pattern extensions are recorded');
ok(patternData.extensions.patterns.every((p) => /not Christopher Alexander/i.test(patternData.extensions.attribution)), 'extension attribution explicitly disclaims Christopher Alexander authorship');
ok(patternData.extensions.patterns.every((p) => p.alexander.every((a) => VERIFIED_TITLES[a.number] === a.title)), 'every extension link to an Alexander pattern uses a verified title');
ok(JSON.parse(read('data/patterns/schema.json')).properties.patterns.maxItems === 20, 'the pattern JSON Schema documents the catalogue bound');
const scenarioData = JSON.parse(read('data/scenarios/site-layouts.json'));
const scenarioValidation = validateScenarios(scenarioData, patternData);
ok(scenarioValidation.ok, `scenario comparison validates${scenarioValidation.errors.length ? ': ' + scenarioValidation.errors.join('; ') : ''}`);
ok(scenarioData.scenarios.length === 3 && scenarioData.scenarios.filter((s) => s.status === 'baseline').length === 1 && scenarioData.baselineId === 'distributed', 'scenario data has exactly three arrangements and one preserved baseline');
const scenarioPage = read('site/design-lab/scenarios/index.html');
ok((scenarioPage.match(/class="scenario-card"/g) || []).length === 3 && scenarioPage.includes('id="scenario-left"') && scenarioPage.includes('id="scenario-right"'), 'scenario page publishes three cards and a two-sided comparison');
ok(scenarioPage.includes('Restore baseline') && scenarioPage.includes('No scenario is automatically ranked') && !/winning|best arrangement|preferred option/i.test(scenarioPage), 'scenario page preserves the baseline and does not declare a winner');
ok(/not a site plan/i.test(scenarioPage) && /not to scale/i.test(scenarioPage) && scenarioPage.includes('No scenario has been tested with residents'), 'scenario page states the schematic and evidence limits');
ok(scenarioPage.includes('Open the baseline site plan') && scenarioPage.includes('site-plan.svg'), 'scenario page links back to the canonical baseline site plan');
scenarioData.scenarios.forEach((s) => {
  const svg = read(`site/design-lab/scenarios/${s.id}.svg`);
  ok(new RegExp('data-scenario-diagram="' + s.id + '"').test(svg) && /<title/.test(svg) && /<desc/.test(svg) && /CC BY-SA 4\.0/.test(svg) && /not to scale|not a construction layout/.test(svg), `scenario ${s.id} SVG has an accessible title, description, licence and schematic caveat`);
});
const annotationData = JSON.parse(read('data/patterns/design-annotations.json'));
const annotationValidation = validateDesignAnnotations(annotationData, patternData, data.concepts);
ok(annotationValidation.ok, `design annotations validate${annotationValidation.errors.length ? ': ' + annotationValidation.errors.join('; ') : ''}`);
const woodlandPage = read('site/design-lab/architecture/hamlet-woodland-cottage/index.html');
const accessiblePage = read('site/design-lab/architecture/hamlet-accessible-garden-home/index.html');
const lodgePage = read('site/design-lab/architecture/common-lodge/index.html');
const offsetPage = read('site/design-lab/architecture/hamlet-offset-stack/index.html');
const courtyardPage = read('site/design-lab/architecture/hamlet-courtyard-residence/index.html');
const crossPage = read('site/design-lab/architecture/hamlet-cross-stacked-retreat/index.html');
const solarPage = read('site/design-lab/architecture/hamlet-solar-studio-stack/index.html');
const woodlandPlan = read('site/design-lab/views/hamlet-woodland-cottage-interior-plan.svg');
ok(/Pattern lens/.test(woodlandPage) && (woodlandPage.match(/lens-button/g) || []).length === 5 && woodlandPage.includes('pattern-lens-plan'), 'Woodland architecture page carries the five-pattern lens and interior overlay');
ok(woodlandPage.includes('Read pattern 127') && woodlandPage.includes('../pattern-language/#pattern-127') && woodlandPage.includes('A reading aid, not a finding'), 'pattern lens links back to the Explorer and states its limits');
ok(woodlandPlan.includes('id="room-w-hall"') && woodlandPlan.includes('id="room-w-living"') && woodlandPlan.includes('id="room-w-bed"'), 'interior plan carries stable room IDs for the annotation overlay');
ok(/Pattern lens/.test(accessiblePage) && accessiblePage.includes('room-e-living') && accessiblePage.includes('room-e-hall') && accessiblePage.includes('Thresholds and approach slopes are not detailed'), 'Accessible Garden Home has an evidence-aware pattern lens');
ok(/Pattern lens/.test(lodgePage) && lodgePage.includes('No interior room model exists') && !lodgePage.includes('pattern-lens-plan') && lodgePage.includes('lens-geometry">text-only'), 'common lodge has text-only annotations without a fabricated interior overlay');
ok([offsetPage, courtyardPage, crossPage, solarPage].every((page) => (page.match(/lens-button/g) || []).length === 5 && page.includes('lens-geometry">authored plan') && !page.includes('lens-geometry">provisional plan') && page.includes('pattern-lens-plan')), 'the remaining four homes carry five annotations over their authored plans');
ok(woodlandPage.includes('lens-geometry">authored plan') && accessiblePage.includes('lens-geometry">authored plan'), 'authored annotations disclose their authored geometry');
ok(Object.keys(annotationData.designs).length === 7 && annotationData.designs['hamlet-offset-stack'].annotations.every((a) => a.geometry === 'authored'), 'annotations cover all six homes and the lodge with explicit geometry provenance');
const lensText = (woodlandPage.match(/<section class="assembly-section pattern-lens"[\s\S]*?<\/section>/) || [''])[0];
ok(!/pattern is satisfied|satisfies the pattern/i.test(lensText + accessiblePage + lodgePage), 'pattern-lens pages do not claim the pattern is satisfied');

const evalScenarios = JSON.parse(read('data/evaluation/scenarios.json'));
const evalRecords = JSON.parse(read('data/evaluation/records.json'));
const evalValidation = validateEvaluation(evalScenarios, evalRecords, patternData, data.concepts);
ok(evalValidation.ok, `resident scenarios and evaluation records validate${evalValidation.errors.length ? ': ' + evalValidation.errors.join('; ') : ''}`);
ok(evalScenarios.scenarios.length === 6 && evalRecords.records.length === 6 && evalRecords.records.every((r) => r.status === 'not-evaluated' && r.reviewer === null && r.date === null && r.observations.length === 0), 'six open records exist and none fabricates an observation, reviewer or date');
const evalPage = read('site/design-lab/evaluation/index.html');
ok((evalPage.match(/class="scenario-card evaluation-card"/g) || []).length === 6 && (evalPage.match(/<tr><th scope="row">/g) || []).length >= 6, 'evaluation page publishes six scenarios and six open records');
ok(evalPage.includes('0 of 6 records contain observations') && evalPage.includes('Not evaluated') && evalPage.includes('No score, index or community-quality rating'), 'evaluation page states zero completed records and avoids scores');
ok(evalPage.includes('record-template.json') && evalPage.includes('How a record is completed') && evalPage.includes('Do not turn the outcome into a score'), 'evaluation page explains the completion method and offers a blank template');
ok(evalPage.includes('../architecture/hamlet-woodland-cottage/') && evalPage.includes('../pattern-language/#pattern-127') && evalPage.includes('../../community/scenarios/'), 'evaluation records link to designs, patterns and the resident scenarios');
ok(!/<form|<input|<textarea/i.test(evalPage), 'evaluation page collects no personal data and uses no form');
const template = JSON.parse(read('site/design-lab/evaluation/record-template.json'));
ok(template.schema === 'containers-hamlet-evaluation-record/v1' && template.status === 'not-evaluated' && template.observations.length === 0 && template.reviewer === null && template.consent === null, 'blank evaluation template requires reviewer, evidence, consent and status');
ok(JSON.parse(read('site/design-lab/evaluation/record-template.json')).note.includes('Do not add observations'), 'blank template warns against invented observations');

const patternPage = read('site/design-lab/pattern-language/index.html');
const siteElementData = JSON.parse(read('data/patterns/site-elements.json'));
const siteValidation = validateSiteElements(siteElementData, patternData);
ok(siteValidation.ok, `pattern site-element mapping validates${siteValidation.errors.length ? ': ' + siteValidation.errors.join('; ') : ''}`);
ok(siteElementData.elements.every((e) => e.selectors.every((s) => s === 'svg' || read('site/assets/site-plan.svg').includes(`id="${s.slice(1)}"`))), 'every mapped site selector exists in the generated site plan');
ok(siteElementData.elements.some((e) => e.id === 'common-land') && siteElementData.elements.some((e) => e.id === 'paths') && siteElementData.elements.some((e) => e.id === 'lodge') && siteElementData.elements.some((e) => e.id === 'homes'), 'site mapping covers common land, paths, lodge and homes');
ok(siteElementData.elements.filter((e) => e.selectors.length === 0).every((e) => /not (shown|legible|highlighted)/i.test(e.note + ' ' + e.description)), 'text-only site elements explain why they cannot be highlighted');
const sitePlanText = read('site/assets/site-plan.svg');
ok(siteElementData.elements.every((e) => e.selectors.every((s) => e.selectors.length === 0 || s === 'svg' || new RegExp('id="' + s.slice(1) + '"').test(sitePlanText))), 'site-plan selector IDs are stable generated IDs');
ok(patternPage.includes('id="pattern-site-plan"') && patternPage.includes('Highlight on site plan') && patternPage.includes('pattern-site-elements'), 'Pattern Explorer exposes the site plan and highlight controls');
ok(patternPage.includes('Site-element key and limitations') && patternPage.includes('The plan does not prove ownership, tenure or public access'), 'Pattern Explorer publishes a text site-element key and ownership caveat');
ok(patternPage.includes('No pattern selected') && patternPage.includes('available without JavaScript'), 'site panel has a no-JS status and text alternative');
ok(!/fetch\(|XMLHttpRequest/.test(read('site/design-lab/pattern-language/patterns.js')), 'site highlighting uses same-origin DOM access, not fetch or XHR');

ok((patternPage.match(/class="pattern-card"/g) || []).length === 20, 'Pattern Language Explorer publishes twenty patterns');
ok(patternData.patterns.every((p) => patternPage.includes(`id="pattern-${p.number}"`) && patternPage.includes(p.title)), 'every pattern has a stable fragment and title');
ok(patternPage.includes('Pattern Language Explorer') && patternPage.includes('not a rulebook') && patternPage.includes('Pattern titles/numbers were checked'), 'Explorer explains purpose and source verification');
ok(patternPage.includes('id="pattern-search"') && patternPage.includes('id="pattern-scale"') && patternPage.includes('id="pattern-element"') && patternPage.includes('id="pattern-evidence"'), 'Explorer provides search and scale/element/evidence filters');
ok(patternPage.includes('pattern-status') && patternPage.includes('aria-live="polite"'), 'Explorer has an accessible live result status');
ok(patternPage.includes('#pattern-104') && patternPage.includes('pattern-37'), 'Explorer exposes stable and related pattern fragments');
ok(patternPage.includes('https://arl.human.cornell.edu/linked%20docs/Alexander_A_Pattern_Language.pdf') && !/<script[^>]+src="https?:/i.test(patternPage) && !/<link[^>]+href="https?:/i.test(patternPage), 'Explorer links the primary source without remote scripts/styles');
ok(exists('site/design-lab/pattern-language/patterns.js') && !/fetch\(|XMLHttpRequest|localStorage|sessionStorage|document\.cookie/.test(read('site/design-lab/pattern-language/patterns.js')), 'Explorer filtering is local and does not store or transmit data');
ok(read('site/design-lab/index.html').includes('pattern-language/'), 'Design Lab gallery links the Pattern Language Explorer');
ok(read('site/design-lab/pattern-language/patterns.js').includes('card.hidden = !ok'), 'Explorer hides non-matching cards rather than removing them from the document');

section('Gallery, editor and residences pages');
const gallery = read('site/design-lab/index.html');
const archivePage = read('site/design-lab/concepts/index.html');
ok((gallery.match(/class="concept-card"/g) || []).length === 6, 'selected gallery has six concept cards');
ok((archivePage.match(/class="concept-card"/g) || []).length === 10, 'concept archive has ten cards');
ok((gallery.match(/class="concept-badge hamlet"/g) || []).length === 6, 'selected gallery marks the six hamlet residences');
ok((archivePage.match(/class="concept-badge editable"/g) || []).length === 3, 'concept archive marks the three editable legacy presets');
ok((archivePage.match(/Inspiration only/g) || []).length >= 6, 'concept archive labels the inspiration-only concepts');
ok(/Six intentionally different hamlet residences/.test(gallery) && /concept archive page/.test(gallery), 'selected gallery links to the preserved archive');
ok(/Concept archive and arrangement studies/.test(archivePage) && /The nine legacy concepts/.test(archivePage), 'archive page introduces the preserved concepts');
ok((gallery.match(/<img /g) || []).length >= 6 && [...gallery.matchAll(/<img [^>]*>/g)].every((m) => /alt="[^"]{12,}"/.test(m[0]) && /width="\d+"/.test(m[0]) && /height="\d+"/.test(m[0])), 'selected gallery images have alt text, width and height');
ok((archivePage.match(/<img /g) || []).length >= 10 && [...archivePage.matchAll(/<img [^>]*>/g)].every((m) => /alt="[^"]{12,}"/.test(m[0])), 'archive images have alt text');
ok(['hamlet-woodland-cottage', 'hamlet-offset-stack', 'hamlet-accessible-garden-home'].every((id) => gallery.includes('editor/?preset=' + id)) && ['woodland-retreat', 'l-shaped-haven', 'woodland-courtyard'].every((id) => archivePage.includes('editor/?preset=' + id)), 'selected gallery and archive link their editable homes');
ok(gallery.includes('residences/') && gallery.includes('Compare the six residences'), 'selected gallery links the hamlet-wide comparison');
ok(gallery.includes('LICENSE.txt') && gallery.includes('CONTENT-LICENSE.md') && archivePage.includes('LICENSE.txt'), 'gallery and archive link their licences');
const visualisations = read('site/design-lab/visualisations/index.html');
ok(exists('site/design-lab/visualisations/index.html') && (visualisations.match(/<img /g) || []).length === 3, 'v1 concept-visualisation page publishes three image placeholders');
ok(/not model-verified|AI-assisted concept visualisations/i.test(visualisations) && /Known gaps in v1/.test(visualisations) && /Version 2 completion checklist/.test(visualisations), 'v1 visualisations page states its limits and the v2 checklist');
ok(/Woodland Cottage/.test(visualisations) && /Offset Stack/.test(visualisations) && /Accessible Garden Home/.test(visualisations) && /Solar Studio Stack/.test(visualisations), 'visualisation page gives per-home guidance rather than a generic cabin template');
ok((visualisations.match(/<img /g) || []).length === 3 && [...visualisations.matchAll(/<img [^>]*>/g)].every((m) => /alt="[^"]{40,}"/.test(m[0]) && /loading=/.test(m[0])), 'v1 concept images have descriptive alternatives and loading policy');
ok(!/<script[^>]+src="https?:/i.test(visualisations) && !/<link[^>]+href="https?:/i.test(visualisations), 'v1 visualisation page has no remote scripts or styles');
const editor = read('site/design-lab/editor/index.html');
ok(editor.includes('id="controls"') && editor.includes('id="plan"') && editor.includes('id="exterior"') && editor.includes('id="cutaway"'), 'editor has controls and the primary synchronized views');
ok(editor.includes('id="edit-storey"') && editor.includes('id="stack-above"') && editor.includes('id="inspect-support"'), 'editor has level selection and stacking operations');
ok(editor.includes('id="elevation-south"') && editor.includes('id="section"') && editor.includes('id="exploded"') && editor.includes('id="solar-summer"') && editor.includes('id="solar-winter"'), 'editor shows elevations, section, exploded levels and solar studies');
ok(editor.includes('id="access-controls"') && editor.includes('id="roof-controls"') && editor.includes('id="support-report"'), 'editor has accessibility, roof and support controls');
ok(editor.includes('id="warning-list"') && editor.includes('id="site-preview"') && editor.includes('id="massing"') && editor.includes('id="summary"'), 'editor has checks, site and massing previews and a summary');
ok(editor.includes('<noscript>') && editor.includes('js/design-schema.js') && editor.includes('js/design-model.js') && editor.includes('concepts-selected.js') && editor.includes('site-data.js'), 'editor has a no-JavaScript message and loads the shared model');
ok(!/<script[^>]+src="https?:/i.test(editor) && !/<link[^>]+href="https?:/i.test(editor), 'editor has no remote scripts or styles');
ok(exists('site/design-lab/LICENSE.txt') && /GNU AFFERO GENERAL PUBLIC LICENSE/.test(read('site/design-lab/LICENSE.txt')), 'full AGPL text is included');
ok(exists('site/design-lab/CONTENT-LICENSE.md') && /CC BY-SA 4\.0/.test(read('site/design-lab/CONTENT-LICENSE.md')), 'Design Lab content licence is present');
ok(exists('site/design-lab/THIRD-PARTY-NOTICES.md'), 'third-party notices file is present');
const residences = read('site/design-lab/residences/index.html');
ok((residences.match(/<tr data-home=/g) || []).length === 6, 'residence comparison has six accessible table rows');
ok(/id="sort-residences"/.test(residences) && /id="filter-storeys"/.test(residences) && /id="filter-arrangement"/.test(residences), 'residence comparison offers sorting and filtering');
ok(/Stacked and single-storey alternatives/.test(residences) && /single-storey translation/.test(residences), 'residence comparison includes single-storey alternatives');
ok(/Architectural diversity assessment/.test(residences) && /0\.8/.test(residences), 'residence comparison includes the rule-based diversity assessment');
ok(/Gross floor area counts nominal module areas/.test(residences) && /No cost or carbon figure is included/.test(residences) && /separate energy table/.test(residences), 'residence comparison states its area and evidence boundaries');
ok(exists('site/design-lab/residences/residences.js') && !/fetch\(|localStorage|sessionStorage/.test(read('site/design-lab/residences/residences.js')), 'residence sorting is local and stores nothing');

section('Architectural galleries and comparison');
for (const c of data.concepts) {
  const page = read(`site/design-lab/architecture/${c.id}/index.html`);
  const slides = (page.match(/class="slide"/g) || []).length;
  ok(/data-slideshow/.test(page) && slides >= 12, `${c.id}: architectural page has at least twelve views`);
  ok(/data-slide-prev/.test(page) && /data-slide-next/.test(page) && /data-slide-all/.test(page), `${c.id}: slideshow has visible keyboard controls`);
  ok(/Ground-floor plan/.test(page) && /South elevation/.test(page) && /Building section/.test(page) && /Exploded levels/.test(page), `${c.id}: gallery includes plans, elevations, section and exploded levels`);
  ok(/Summer solar study/.test(page) && /Winter solar study/.test(page), `${c.id}: gallery includes summer and winter solar studies`);
  if (c.levels.length > 1) ok(/Upper-floor plan/.test(page), `${c.id}: two-storey gallery includes an upper-floor plan`);
  ok(/Geometry-backed drawing/.test(page) && /Illustrative \/ explanatory study/.test(page) && /<noscript>/.test(page), `${c.id}: distinguishes drawing types and explains the no-JS fallback`);
  ok(/Accessibility/.test(page) && /Structural review register/.test(page) && /Levels, stacking and support/.test(page), `${c.id}: accessibility, structural and stacking sections are present`);
  ok(!/setInterval|setTimeout/.test(read('site/design-lab/architecture.js')), `${c.id}: slideshow has no auto-advance timer`);
}
ok(exists('site/design-lab/architecture.css') && exists('site/design-lab/architecture.js') && !/<script[^>]+src="https?:/i.test(read('site/design-lab/architecture.css')), 'architectural gallery styles and script are local');
const compare = read('site/design-lab/compare/index.html');
ok((compare.match(/<option /g) || []).length === 32 && (compare.match(/class="compare-panel"/g) || []).length === 2, 'comparison page offers sixteen concepts and two side-by-side panels');
ok(/Storeys and massing/.test(compare) && /Nominal conditioned footprint/.test(compare) && /Accessibility/.test(compare) && /Structural \/ installation review/.test(compare), 'comparison shows massing, area, envelope, accessibility and structural metrics');
ok(!/\b(kWh|kgCO2|cost \$|\$\d)/i.test(compare), 'comparison contains no invented energy, carbon or cost figures');
ok(/All sixteen concepts/.test(compare) && /<caption>/.test(compare) && /<th scope="col">/.test(compare), 'comparison includes an accessible all-concepts table');
ok(exists('site/design-lab/compare.css') && exists('site/design-lab/compare.js') && !/fetch\(|localStorage|sessionStorage/.test(read('site/design-lab/compare.js')), 'comparison is local and does not store or transmit data');

const lodge = data.concepts.find((c) => c.id === 'common-lodge');
ok(lodge && lodge.features.interior_uses.includes('Shared kitchen') && lodge.modules.some((m) => m.zones.some((z) => z.type === 'bathroom')) && lodge.porches.some((p) => p.screened) && lodge.connections.some((c) => c.glazed && c.door_type === 'insulated-sliding'), 'common lodge keeps its shared kitchen, washrooms, glazed hall and screened veranda');
ok(lodge.access.step_free_entrance && lodge.levels.length === 1, 'common lodge keeps its step-free single-storey default');

section('Envelope assemblies and vegetation systems');
for (const c of data.concepts) {
  const env = c.envelope;
  ok(env && env.version === '1.0' && Schema.ENVELOPE_ASSEMBLIES.indexOf(env.assembly) >= 0 && env.layers.length >= 4, `${c.id}: versioned envelope assembly with layers`);
  const wall1 = Model.wallSectionSVG(c, c.modules[0].id, { idPrefix: 'test-wall-' + c.id });
  const wall2 = Model.wallSectionSVG(c, c.modules[0].id, { idPrefix: 'test-wall-' + c.id });
  ok(wall1 === wall2 && /role="img"/.test(wall1) && /<title id=/.test(wall1) && /<desc id=/.test(wall1) && /CC BY-SA 4\.0/.test(wall1), `${c.id}: wall section is deterministic and accessible`);
  const summer = Model.renderAxo(c, { idPrefix: 'test-summer-' + c.id });
  const winter = Model.renderAxo(c, { idPrefix: 'test-winter-' + c.id, season: 'winter' });
  ok(summer !== winter, `${c.id}: summer and winter views differ`);
  const exp = Model.exposureProfile(c);
  ok(['north','east','south','west'].every((f) => typeof exp.glazing_by_face[f] === 'number') && exp.glazing_total_m2 >= 0 && /No energy savings/.test(exp.note), `${c.id}: approximate window exposure has no energy or privacy score`);
  (c.vegetation || []).forEach((v) => {
    ok(Schema.VEGETATION_TYPES.indexOf(v.type) >= 0 && v.offset_m >= 0.3 && /independent|piles|posts|footing/i.test(v.support), `${c.id} ${v.id}: vegetation is independently supported and clear of the wall`);
  });
  const warnings = Model.assess(c).warnings.map((w) => w.code);
  ok(warnings.indexOf('envelope-condensation') >= 0 && warnings.indexOf('envelope-fire') >= 0 && warnings.indexOf('envelope-moisture') >= 0, `${c.id}: envelope condensation, fire and moisture warnings are present`);
}
const vegTypes = new Set();
data.concepts.forEach((c) => { if ((c.trellises || []).length) vegTypes.add('trellis'); (c.vegetation || []).forEach((v) => vegTypes.add(v.type)); });
ok(['trellis', 'living-wall', 'edible-wall', 'privacy-screen'].every((t) => vegTypes.has(t)), 'all four vegetation systems have examples');
ok(['rigid-board', 'mineral-wool', 'wood-fibre', 'spray-foam', 'hybrid'].every((a) => data.concepts.some((c) => c.envelope.assembly === a)), 'all five envelope assemblies have examples');
ok(['rigid-board', 'mineral-wool', 'wood-fibre', 'spray-foam', 'hybrid'].every((a) => exists(`site/design-lab/systems/wall-${a}.svg`)), 'shared wall sections exist for all five assemblies');
const badEnv = clone(data.concepts[0]); badEnv.envelope.assembly = 'not-real';
ok(!Schema.validateSchema(badEnv).ok, 'unknown envelope assemblies are rejected');
const vegSource = data.concepts.find((c) => c.vegetation && c.vegetation.length);
const badVeg = clone(vegSource); badVeg.vegetation[0].offset_m = 0.1;
ok(!Schema.validateSchema(badVeg).ok, 'vegetation closer than 300 mm is rejected');

section('Roof forms, solar and foundations');
for (const c of hamlet) {
  ok(Schema.ROOF_FORMS.indexOf(c.roof_form.type) >= 0 && c.roof_form.pitch_deg >= 0 && c.roof_form.pitch_deg <= 45, `${c.id}: roof form and pitch are valid`);
  const rg = Model.roofGeometry(c);
  ok(rg.top_m > 0 && rg.roofArea_m2 > 0, `${c.id}: roof geometry returns a top elevation and area`);
  const summer = Model.renderSolarStudy(c, { idPrefix: 'test-solar-summer-' + c.id, season: 'summer' });
  const winter = Model.renderSolarStudy(c, { idPrefix: 'test-solar-winter-' + c.id, season: 'winter' });
  ok(summer !== winter && /65°/.test(summer) && /20°/.test(winter) && /no energy/i.test(summer.replace(/<[^>]+>/g, ' ')), `${c.id}: summer and winter solar studies differ and state their limits`);
  const sec = Model.solarSectionSVG(c, c.modules[0].id, { idPrefix: 'test-solar-section-' + c.id });
  ok(/role="img"/.test(sec) && /CC BY-SA 4\.0/.test(sec), `${c.id}: solar tilt section is accessible`);
  const f = c.foundation;
  ok(f && Schema.FOUNDATION_SYSTEMS.indexOf(f.system) >= 0 && f.clearance_m >= 0.45 && f.clearance_m <= 2, `${c.id}: elevated foundation configuration`);
  const fsec = Model.foundationSectionSVG(c, { idPrefix: 'test-foundation-' + c.id });
  ok(/role="img"/.test(fsec) && /no compaction/.test(fsec), `${c.id}: foundation section is accessible and records no compaction`);
}
/* Cedar and Fern both have one simple gable: it sheds snow and is cheap to build. The arrangements under them differ. */
ok(['gable', 'shed', 'flat', 'butterfly', 'solar-ready'].every((t) => hamlet.some((c) => c.roof_form.type === t)), 'five roof forms are represented across the six homes');
ok(new Set(hamlet.filter((c) => c.roof_form.type === 'gable').map((c) => Model.architectureFeatures(c).arrangement)).size === hamlet.filter((c) => c.roof_form.type === 'gable').length, 'the homes that share a roof form have different arrangements');
const badRoof = clone(data.concepts.find((c) => c.id === 'common-lodge')); badRoof.roof_form.solar_side = 'north';
ok(!Schema.validateSchema(badRoof).ok, 'north-side roof solar is rejected');
const badArray = clone(data.concepts.find((c) => c.id === 'common-lodge')); badArray.solar_array.side = 'north';
ok(!Schema.validateSchema(badArray).ok, 'north-side solar array is rejected');
const badFoundation = clone(base); badFoundation.foundation.system = 'magic-pad';
ok(!Schema.validateSchema(badFoundation).ok, 'unknown foundation systems are rejected');

section('Accessibility and structural review');
for (const c of hamlet) {
  const a = Model.accessibilityProfile(c);
  ok(a.classification !== 'not-assessed', `${c.id}: accessibility is classified`);
  ok(a.entrance_door_width_m >= 0.86, `${c.id}: the entrance door is at least 0.86 m wide in the concept`);
  ok(a.step_free_entrance, `${c.id}: a step-free entrance is recorded`);
  if (c.levels.length > 1) {
    ok(a.classification !== 'fully-accessible-single-storey', `${c.id}: a two-storey home is not classified as fully accessible`);
    ok(a.issues.some((i) => i.code === 'lift-reserve') || a.issues.some((i) => i.code === 'vertical-access'), `${c.id}: vertical access or lift-reserve limitations are explicit`);
    ok(a.stair && a.stair.present, `${c.id}: a stair is recorded for the upper floor`);
  }
  const review = Model.structuralReview(c);
  ok(review.concerns.length >= 16, `${c.id}: the structural review register covers corner castings, loads, openings, cantilevers, stability, wind, snow, foundation, connections, crane, transport, fire, corrosion, thermal bridges and moisture`);
  ok(review.concerns.every((x) => Schema.REVIEW_STATUSES.indexOf(x.status) >= 0), `${c.id}: every structural concern has a visible review status`);
  ok(review.model_status !== 'professionally-verified', `${c.id}: automatic generation never claims professional verification`);
  if (c.levels.length > 1) {
    ok(review.concerns.find((x) => x.id === 'vertical-load-transfer').status === 'requires-review', `${c.id}: vertical load transfer is flagged for review`);
    ok(review.concerns.find((x) => x.id === 'lateral-stability').status === 'requires-review', `${c.id}: lateral stability is flagged for review`);
    ok(review.concerns.find((x) => x.id === 'fire-separation').status === 'requires-review', `${c.id}: fire separation is flagged for review`);
  }
}
const badAccess = clone(base); badAccess.access.classification = 'fully-accessible';
ok(!Schema.validateSchema(badAccess).ok, 'unknown accessibility classifications are rejected');
const verifiedReview = clone(base);
verifiedReview.review.concerns['corner-castings'] = { status: 'professionally-verified' };
ok(!Schema.validateSchema(verifiedReview).ok, 'a professionally verified structural claim without evidence is rejected');

section('Diversity, sustainability and shared data model');
for (const c of hamlet) {
  const sus = Model.sustainabilityProfile(c);
  ok(sus.gross_floor_area_m2 > 0 && sus.ground_coverage_m2 > 0 && sus.usable_floor_area_m2 === null, `${c.id}: sustainability profile reports geometry and refuses unusable precision`);
  ok(sus.missing_inputs.length >= 5 && sus.comparator.includes('timber-frame'), `${c.id}: sustainability profile lists missing inputs and a timber comparator`);
  ok(sus.qualitative.strengths.length >= 1 && sus.qualitative.tradeoffs.length >= 1, `${c.id}: sustainability profile separates strengths from trade-offs`);
  ok(!/\b(kWh|kgCO2|\$\d|cost of)\b/i.test(JSON.stringify(sus)), `${c.id}: sustainability profile contains no invented energy, carbon or cost result`);
}
const diversityA = Model.architectureFeatures(cottage);
ok(diversityA.storeys === 1 && diversityA.roof_type === 'gable' && diversityA.arrangement === 'hall-pair', 'diversity features describe the cottage massing');
const offsetConcept = hamlet.find((c) => c.id === 'hamlet-offset-stack');
ok(Model.architectureFeatures(offsetConcept).arrangement === 'offset-stack', 'diversity features describe the two-storey offset stack');
const sim = Model.architecturalSimilarity(cottage, offsetConcept);
ok(sim.score < 0.8 && sim.matchingFeatures.indexOf('roof_type') < 0, 'the cottage and offset stack are not flagged as similar');
const colorOnly = clone(offsetConcept);
colorOnly.modules.forEach((m) => { m.cladding.colour = '#ff0000'; });
ok(Model.architecturalSimilarity(offsetConcept, colorOnly).score === 1, 'colour changes do not alter the architectural similarity score');

const legacy = { schema: Schema.LEGACY_SCHEMA, name: 'Legacy pair', preset: 'pair', modules: 2, module: { length_m: 12.192, width_m: 2.438, nominal: true }, envelope: { external_insulation_mm: 150, cladding: 'timber', roof: 'solar' }, porch: { depth_m: 3, start_m: 3, length_m: 4, screened: true }, openings: [{ id: 'W-N', face: 'north', position_m: 4, width_m: 1.2 }, { id: 'W-S', face: 'south', position_m: 8, width_m: 1.2 }], status: 'concept only', professional_review_required: true };
const migrated = Schema.migrateV01(legacy);
ok(migrated.design.schema === Schema.SCHEMA && migrated.design.modules.length === 2, 'v0.1 pair migrates to two explicit modules');
ok(Model.assess(migrated.design).ok, 'the migrated v0.1 pair has valid geometry');
ok(migrated.report.unmapped.join(' ').includes('storeys'), 'the v0.1 migration reports that vertical geometry and review evidence did not exist');
const round = clone(base);
ok(JSON.stringify(Schema.canonicalize(round)) === JSON.stringify(Schema.canonicalize(round)), 'JSON round trip is stable');
ok(Schema.summary(round).moduleCount === 1 && Schema.summary(round).storeyCount === 1 && Schema.summary(round).openingCount > 0, 'summary derives counts from the design');
ok(Schema.migrateAny(base).design.schema === Schema.SCHEMA, 'migrateAny accepts a current design without changing its schema');

section('Cabin A adapter');
const cabinBefore = read('data/cabin-a.json');
const cabin = JSON.parse(cabinBefore);
const adapted = fromCabinA(cabin);
ok(adapted.design.modules.length === 1 && adapted.design.modules[0].type === '40ft', 'Cabin A adapts as a single 40-foot module');
ok(adapted.design.modules[0].openings.length === cabin.openings.length, 'Cabin A openings adapt without loss of count');
ok(adapted.report.unmapped.includes('fixtures') && adapted.report.unmapped.includes('ramps') && adapted.report.unmapped.includes('trellis'), 'Cabin A adapter reports unmapped fixtures, ramps and trellis');
const proposal = toCabinAProposal(adapted.design, cabin);
ok(proposal.report.compatible && proposal.spec.openings.length === adapted.design.modules[0].openings.length, 'a compatible design can produce a Cabin A proposal');
ok(proposal.report.unmapped.length > 0, 'the Cabin A proposal reports its losses');
ok(read('data/cabin-a.json') === cabinBefore, 'the authoritative Cabin A file is unchanged');
const lodgeBefore = read('data/lodge.json');
ok(JSON.parse(lodgeBefore).id === 'lodge' && exists('models/lodge/floor-plan.svg'), 'the authoritative lodge data and drawings remain available');

const siteData = JSON.parse(read('data/site.json'));
section('Phase 3 interior spatial model');
const selectedHomes = data.concepts.filter((c) => c.role === 'hamlet-selected');
ok(selectedHomes.length === 6 && selectedHomes.filter((c) => c.levels.length === 1).length === 3 && selectedHomes.filter((c) => c.levels.length === 2).length === 3, 'the selected set has three single-storey and three two-storey homes');
ok(selectedHomes.filter((c) => c.access.target === 'accessible').length === 2 && selectedHomes.filter((c) => c.access.target === 'accessible').every((c) => c.levels.length === 1), 'exactly two selected homes are whole-home accessible demonstrations and both are single-storey');
ok(!data.concepts.some((c) => c.role === 'archive-experimental'), 'no duplicate experimental archive is retained after the two-storey selected homes are restored');
for (const c of selectedHomes) {
  const v = Interior.validate(c);
  const a = Interior.accessibilityEvidence(c);
  ok(c.interior && c.interior.schema === Interior.SCHEMA, `${c.id}: interior spatial model is present and versioned`);
  ok(c.interior.rooms.length >= 4, `${c.id}: interior has at least four rooms`);
  ok(v.invalid.length === 0, `${c.id}: interior geometry has no invalid contradictions${v.invalid.length ? ': ' + v.invalid.map((i) => i.code).join(', ') : ''}`);
  ok(typeof a.classification === 'string' && a.classification !== 'fully-accessible-single-storey', `${c.id}: accessibility is not overclaimed as fully accessible`);
  ok(c.levels.length === 1 ? a.singleStorey : !a.singleStorey, `${c.id}: accessibility evidence records the correct storey condition`);
  const plan = Interior.planSVG(c, { idPrefix: 'test-interior-' + c.id });
  ok(plan === Interior.planSVG(c, { idPrefix: 'test-interior-' + c.id }) && /data-interior-plan="true"/.test(plan) && /<title id=/.test(plan) && /<desc id=/.test(plan), `${c.id}: interior plan is deterministic and accessible`);
  ok(exists(`site/design-lab/views/${c.id}-interior-plan.svg`) && exists(`site/design-lab/illustration/${c.id}/interior.md`), `${c.id}: interior plan and prompt are published`);
}
const authoredHomes = selectedHomes.filter((c) => c.interior.status === 'authored');
ok(authoredHomes.length === 6 && authoredHomes.every((c) => c.interior.partitions.length && c.interior.doors.length && c.interior.fixtures.length), 'all six homes have authored interiors with partitions, doors and fixtures');
for (const c of selectedHomes) ok(c.modules.every((m) => c.interior.fixtures.filter((f) => f.type === 'heater' && c.interior.rooms.find((r) => r.id === f.room).module === m.id).length === 1), `${c.id}: every container has one heater`);
for (const c of selectedHomes.filter((h) => h.levels.length > 1)) {
  const parts = Model.externalStairParts(c), flights = parts.filter((s) => s.kind === 'flight'), heights = flights.flatMap((s) => s.z);
  const target = c.external_stairs[0].serves === 'Roof terrace' ? Model.roofGeometry(c).segments.find((g) => g.terrace).top_m : Model.moduleBase(c.modules[1]);
  ok(Math.min(...heights) === 0 && Math.abs(Math.max(...heights) - target) < 0.03, `${c.id}: the outside stair runs from the ground to the upper level`);
  ok(flights.every((s) => { const run = Math.hypot(s.poly[1][0] - s.poly[0][0], s.poly[1][1] - s.poly[0][1]), rise = s.z[1] - s.z[0]; return rise / s.steps <= 0.2 && run / s.steps >= 0.25; }), `${c.id}: outside treads are at least 0.25 m deep and risers at most 0.2 m`);
  ok(!flights.some((s) => c.modules.some((m) => Model.overlapArea(s.poly, Model.moduleCorners(m)) > 0.01)), `${c.id}: the outside stair stays clear of the containers`);
  const at = (f) => { const r = c.interior.rooms.find((x) => x.id === f.room), m = c.modules.find((x) => x.id === r.module); return Interior.rectCorners(f).map((p) => Model.transformModulePoint(m, p)); };
  const box = (list) => { const p = list.flatMap(at); return [0, 1].flatMap((k) => [Math.min(...p.map((q) => q[k])), Math.max(...p.map((q) => q[k]))]); };
  const stair = box(c.interior.fixtures.filter((f) => f.type === 'stair')), hole = box(c.interior.fixtures.filter((f) => f.type === 'stair-void'));
  ok(hole[0] >= stair[0] - 0.06 && hole[1] <= stair[1] + 0.06 && hole[2] >= stair[2] - 0.06 && hole[3] <= stair[3] + 0.06, `${c.id}: the opening in the upper floor sits over the stair`);
  ok(c.interior.links.some((l) => l.type === 'stair'), `${c.id}: the two floors are joined by a recorded stair`);
  const cutOff = clone(c); cutOff.interior.links = cutOff.interior.links.filter((l) => l.type !== 'stair');
  ok(Interior.validate(cutOff).invalid.some((i) => i.code === 'room-connectivity'), `${c.id}: upper rooms without a stair are rejected`);
}
section('Joins between containers');
for (const c of selectedHomes) {
  const o = Model.outsideSurface(c), env = Thermal.envelope(c);
  ok(o.total_m2 > 0 && o.wall_m2 <= o.wall_gross_m2 + 0.001 && near(env.outside_m2, o.total_m2, 0.06), `${c.id}: the heat model uses the drawn outside surface`);
  ok(near(o.stacked_m2, c.modules.length > 1 && c.levels.length > 1 ? Model.overlapArea(Model.moduleCorners(c.modules[0]), Model.moduleCorners(c.modules[1])) : 0, 0.01), `${c.id}: stacked floors are not counted as outside surface`);
  ok(o.joins.every((j) => j.sides_m2 > 0) && o.joins.length === c.connections.filter((k) => k.glazed || k.enclosed).length, `${c.id}: every link adds its own sides`);
}
{
  const c = selectedHomes.find((h) => h.id === 'hamlet-accessible-garden-home'), [a, b] = c.modules, o = Model.outsideSurface(c), run = a.shared_m[1] - a.shared_m[0], L = a.nominal.length_m;
  const west = (m) => m.position_m[0] - L / 2;
  ok(!c.connections.length && near(o.shared_wall_m2, run * a.nominal.height_m, 0.2) && near(o.wall_gross_m2 - o.wall_m2, 2 * o.shared_wall_m2, 0.4), 'Fern has no link, and its shared wall is left out of the outside surface');
  ok([a, b].every((m) => near(west(m) + m.shared_m[0], Math.max(west(a), west(b)), 0.001) && near(west(m) + m.shared_m[1], Math.min(west(a), west(b)) + L, 0.001)), 'the recorded shared wall matches where the containers overlap');
  const doorways = (m) => m.openings.filter((x) => x.face === m.shared_face && x.type === 'opening').map((x) => [west(m) + x.position_m, x.width_m, x.height_m]);
  ok(doorways(a).length === 2 && doorways(a).every((x, i) => x.every((v, k) => near(v, doorways(b)[i][k], 0.001))), 'doorways through the shared wall line up in both containers');
  ok(a.openings.filter((x) => x.face === a.shared_face && x.type !== 'opening').every((x) => x.position_m + x.width_m / 2 < a.shared_m[0] - Energy.skinOf(a) + 0.001), 'the porch door is outside the shared part of the wall');
  const strips = [a, b].map(Energy.skinStripCorners);
  ok(strips.every(Boolean) && Model.overlapArea(strips[0], Energy.skinCorners(b)) < 0.001 && Model.overlapArea(strips[1], Energy.skinCorners(a)) < 0.001, 'insulation past the shared wall does not run into the other container');
}
/* A 0.84 m wide disc walked through each container of the one-storey homes. */
{
  const R = 0.42, G = 0.02;
  const clear = (c, m, from, goals) => {
    const rooms = Object.fromEntries(c.interior.rooms.map((r) => [r.id, r])), e = Interior.clearEnvelope(m), solid = c.interior.fixtures.filter((f) => rooms[f.room].module === m.id).map((f) => [f.position_m[0] - f.size_m[0] / 2, f.position_m[0] + f.size_m[0] / 2, f.position_m[1] - f.size_m[1] / 2, f.position_m[1] + f.size_m[1] / 2]);
    c.interior.partitions.filter((p) => p.module === m.id && !atOpening(m, p)).forEach((p) => {
      const k = p.from[0] === p.to[0] ? 1 : 0, len = p.to[k] - p.from[k], x = c.interior.doors.find((q) => q.partition === p.id), mid = x && p.from[k] + len * x.position_m, runs = x ? [[p.from[k], mid - x.width_m / 2], [mid + x.width_m / 2, p.to[k]]] : [[p.from[k], p.to[k]]], s = p.from[1 - k];
      runs.forEach(([a, b]) => solid.push(k ? [s - 0.05, s + 0.05, a, b] : [a, b, s - 0.05, s + 0.05]));
    });
    const free = (p) => p[0] > e.minX + R && p[0] < e.maxX - R && p[1] > e.minY + R && p[1] < e.maxY - R && solid.every((q) => Math.hypot(Math.max(q[0] - p[0], 0, p[0] - q[1]), Math.max(q[2] - p[1], 0, p[1] - q[3])) >= R - 0.005);
    const key = (p) => p.map((v) => Math.round(v / G)).join(), seen = new Set([key(from)]), queue = free(from) ? [from] : [], left = new Set(goals);
    for (let n = 0; n < queue.length && left.size; n++) { const p = queue[n]; left.forEach((g) => { if (Math.hypot(p[0] - g.at[0], p[1] - g.at[1]) < 0.65) left.delete(g); }); [[G, 0], [-G, 0], [0, G], [0, -G]].forEach(([dx, dy]) => { const q = [p[0] + dx, p[1] + dy]; if (!seen.has(key(q)) && free(q)) { seen.add(key(q)); queue.push(q); } }); }
    return [...left].map((g) => `${m.id} ${g.id}`);
  };
  const at = (m, id) => { const x = m.openings.find((q) => q.id === id), y = m.nominal.width_m / 2, L = m.nominal.length_m / 2; return { id, at: x.face === 'east' ? [L - 0.07, x.position_m - y] : x.face === 'west' ? [0.07 - L, x.position_m - y] : [x.position_m - L, x.face === 'north' ? 0.07 - y : y - 0.07] }; };
  const ROUTES = {
    'hamlet-accessible-garden-home': [[[2.4, 0.2], ['m1-e1', 'm1-s1', 'm1-s2', 'm1-s3'], { id: 'bathroom', at: [0.6, 0.37] }], [[0.6, -0.5], ['m2-n1', 'm2-s1', 'm2-n2']]],
    'hamlet-woodland-cottage': [[[2.4, -0.7], ['m1-e1'], { id: 'bathroom', at: [-1.5, 0] }], [[-2.4, 0], ['m2-w1', 'm2-s2'], { id: 'living room', at: [2.4, 0.4] }]],
    'hamlet-courtyard-residence': [[[-1.1, -0.6], ['m1-n1', 'm1-s1', 'm1-s3'], { id: 'bathroom door', at: [1.5, 0.249] }, { id: 'bedroom', at: [2.6, 0.7] }], [[-5.4, -0.2], ['m2-w1', 'm2-n2'], { id: 'storage door', at: [1.8, -0.249] }, { id: 'view room', at: [3.2, -0.6] }]]
  };
  for (const [id, plan] of Object.entries(ROUTES)) {
    const c = selectedHomes.find((h) => h.id === id), stuck = plan.flatMap(([from, doors, ...more], k) => clear(c, c.modules[k], from, [...doors.map((x) => at(c.modules[k], x)), ...more]));
    ok(!stuck.length, `${id}: a 0.84 m wide route reaches every door and room${stuck.length ? ' (blocked: ' + stuck.join(', ') + ')' : ''}`);
  }
}
{
  const c = selectedHomes.find((h) => h.id === 'hamlet-courtyard-residence'), [a, b] = c.modules, o = Model.outsideSurface(c), mid = (m, id) => { const s = Model.openingSegment(m, m.openings.find((x) => x.id === id)); return [0, 1].map((k) => (s[0][k] + s[1][k]) / 2); };
  ok(!c.connections.length && near(o.shared_wall_m2, b.nominal.width_m * b.nominal.height_m, 0.2) && Energy.skinAt(b, 'west') === 0, 'Pine has no link: the end of one container stands against the other');
  ok(Math.hypot(...mid(a, 'm1-s3').map((v, k) => v - mid(b, 'm2-w1')[k])) < 0.06, 'Pine: the doorway lines up in both containers');
  ok(Model.overlapArea(Energy.skinStripCorners(a), Energy.skinCorners(b)) < 0.001 && a.openings.filter((x) => x.face === 'south' && x.type !== 'opening').every((x) => x.position_m - x.width_m / 2 > a.shared_m[1] + Energy.skinOf(b)), 'Pine: insulation and courtyard doors stop clear of the other container');
  const [r, s] = Model.roofGeometry(c).segments;
  ok(near(r.maxY, s.minY, 0.001), 'Pine: the two roofs meet and do not overlap');
}
{
  const c = selectedHomes.find((h) => h.id === 'hamlet-woodland-cottage'), hall = c.connections[0], walls = Model.hallWalls(hall), [a, b] = c.modules, e = (m, s) => m.position_m[0] + (s * m.nominal.length_m) / 2;
  ok(!hall.glazed && hall.enclosed && walls.map((w) => w.face).join() === 'north,south' && near(hall.position_m[0] - hall.length_m / 2, e(a, 1), 0.001) && near(hall.position_m[0] + hall.length_m / 2, e(b, -1), 0.001), 'Cedar: an insulated hall closes the gap between the containers');
  ok(Energy.skinAt(a, 'east') === 0 && Energy.skinAt(b, 'west') === 0 && near(Model.outsideSurface(c).joins[0].sides_m2, 2 * hall.length_m * 2.906, 0.15), 'Cedar: only the two short hall walls face the weather');
  ok(walls.every((w) => w.openings.some((x) => /door/.test(x.type)) && w.openings.every((x) => x.position_m - x.width_m / 2 > 0.05 && x.position_m + x.width_m / 2 < hall.length_m - 0.05)), 'Cedar: the hall has a door on each side, inside its walls');
  ok(selectedHomes.every((h) => !h.connections.some((k) => k.glazed)), 'no home has a glass link');
}

section('Inside stairs');
ok(selectedHomes.filter((h) => h.levels.length > 1).every((h) => h.interior.fixtures.filter((f) => f.type === 'stair').every((f) => f.steps)), 'every two-storey home records the steps of its inside stair');
for (const c of selectedHomes.filter((h) => h.interior.fixtures.some((f) => f.type === 'stair' && f.steps))) {
  const toLocal = (m, w) => { const a = -(m.rotation_deg || 0) * Math.PI / 180, x = w[0] - m.position_m[0], y = w[1] - m.position_m[1]; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
  const list = c.interior.fixtures, flights = list.filter((f) => f.type === 'stair').sort((a, b) => a.rise_m[0] - b.rise_m[0]), low = c.modules[0], high = c.modules[1];
  const rise = high.elevation_m - low.elevation_m, treads = flights.flatMap((f) => { const len = f.direction[1] === 'x' ? f.size_m[0] : f.size_m[1], sign = f.direction[0] === '+' ? 1 : -1, k = f.direction[1] === 'x' ? 0 : 1; return Array.from({ length: f.steps }, (_, i) => ({ f, going: len / f.steps, top: f.rise_m[0] + (f.rise_m[1] - f.rise_m[0]) * (i + 1) / f.steps, at: [0, 1].map((q) => f.position_m[q] + (q === k ? sign * (-len / 2 + (i * len) / f.steps) : 0)), mid: [0, 1].map((q) => f.position_m[q] + (q === k ? sign * (-len / 2 + ((i + 0.5) * len) / f.steps) : 0)) })); });
  const risers = [...treads.map((t, i) => t.top - (i ? treads[i - 1].top : 0)), rise - treads.at(-1).top];
  ok(risers.every((r) => near(r, risers[0], 0.003) && r <= 0.2), `${c.id}: ${risers.length} equal risers of ${Math.round(risers[0] * 1000)} mm reach the upper floor`);
  ok(treads.every((t) => t.going >= 0.255 - 1e-6) && flights.every((f) => (f.direction[1] === 'x' ? f.size_m[1] : f.size_m[0]) >= 0.86 - 1e-6), `${c.id}: treads are at least 255 mm deep and flights 0.86 m wide`);
  const voids = list.filter((f) => f.type === 'stair-void'), open = (p) => { const q = toLocal(high, Model.transformModulePoint(low, p)); return voids.some((v) => Math.abs(q[0] - v.position_m[0]) <= v.size_m[0] / 2 + 1e-6 && Math.abs(q[1] - v.position_m[1]) <= v.size_m[1] / 2 + 1e-6); };
  const under = treads.flatMap((t) => [t.at, t.mid].filter((p) => !open(p)).map(() => low.nominal.height_m - t.top));
  ok(under.length > 0 && Math.min(...under) >= 1.9, `${c.id}: headroom under the upper floor is at least 1.9 m (lowest ${Math.min(...under).toFixed(2)} m)`);
  const box = (f) => { const p = Interior.rectCorners(f); return [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))]; };
  const hit = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 0.005 && Math.min(a[3], b[3]) - Math.max(a[2], b[2]) > 0.005;
  const mod = (f) => c.interior.rooms.find((r) => r.id === f.room).module;
  const clash = list.flatMap((a, i) => list.slice(i + 1).filter((b) => mod(a) === mod(b) && hit(box(a), box(b))).map((b) => [a, b])).filter(([a, b]) => !(a.type === 'counter' && b.type === 'stair'));
  ok(!clash.length, `${c.id}: no fittings overlap${clash.length ? ': ' + clash.map((p) => p.map((f) => f.id).join(' and ')).join(', ') : ''}`);
  /* Walk a 0.84 m wide disc through each floor: front door to every room door and the stair foot, then stair head to every room door and outside door. */
  const R = 0.42, G = 0.02, cell = (p) => `${Math.round(p[0] / G)},${Math.round(p[1] / G)}`;
  const hallRoom = c.interior.rooms.find((r) => r.connection), inHall = (f) => !!hallRoom && f.room === hallRoom.id;
  const walk = (m, from, goals, hall) => {
    const xs = hall && hallRoom.polygon.map((p) => p[0]), ys = hall && hallRoom.polygon.map((p) => p[1]);
    const env = hall ? { minX: Math.min(...xs) + R, maxX: Math.max(...xs) - R, minY: Math.min(...ys), maxY: Math.max(...ys) } : Interior.clearEnvelope(m);
    const walls = c.interior.partitions.filter((p) => p.module === m.id).flatMap((p) => { const len = Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1]), u = [(p.to[0] - p.from[0]) / len, (p.to[1] - p.from[1]) / len], cuts = c.interior.doors.filter((x) => x.partition === p.id).map((x) => { const mid = x.position_m * len; return [mid - x.width_m / 2, mid + x.width_m / 2]; }).sort((q, w) => q[0] - w[0]); let s = 0; const out = []; [...cuts, [len, len]].forEach(([q, w]) => { if (q > s) out.push([[p.from[0] + u[0] * s, p.from[1] + u[1] * s], [p.from[0] + u[0] * q, p.from[1] + u[1] * q]]); s = w; }); return out.map(([q, w]) => [Math.min(q[0], w[0]), Math.max(q[0], w[0]), Math.min(q[1], w[1]), Math.max(q[1], w[1])]); });
    const solid = [...walls, ...list.filter((f) => mod(f) === m.id && inHall(f) === !!hall).map(box)];
    const free = (p) => p[0] >= env.minX && p[0] <= env.maxX && p[1] - R >= env.minY - 0.01 && p[1] + R <= env.maxY + 0.01 && solid.every((b) => Math.hypot(Math.max(b[0] - p[0], 0, p[0] - b[1]), Math.max(b[2] - p[1], 0, p[1] - b[3])) >= R - 0.005);
    const seen = new Map(), queue = [[Math.round(from[0] / G) * G, Math.round(from[1] / G) * G]]; if (free(queue[0])) seen.set(cell(queue[0]), queue[0]);
    while (queue.length && seen.size) { const p = queue.pop(); [[G, 0], [-G, 0], [0, G], [0, -G]].forEach((s) => { const q = [p[0] + s[0], p[1] + s[1]]; if (!seen.has(cell(q)) && free(q)) { seen.set(cell(q), q); queue.push(q); } }); }
    const reached = [...seen.values()];
    return goals.filter((g) => !reached.some((p) => Math.hypot(p[0] - g.at[0], p[1] - g.at[1]) < g.near)).map((g) => g.id);
  };
  const doorAt = (m) => c.interior.doors.map((x) => ({ x, p: c.interior.partitions.find((q) => q.id === x.partition) })).filter(({ p }) => p.module === m.id).map(({ x, p }) => ({ id: x.id, near: 0.5, at: [0, 1].map((k) => p.from[k] + (p.to[k] - p.from[k]) * x.position_m) }));
  const local = (m, o) => { const s = Model.openingSegment(m, o); return toLocal(m, [0, 1].map((k) => (s[0][k] + s[1][k]) / 2)); };
  const outer = (m) => m.openings.filter((o) => o.type === 'door').map((o) => ({ id: o.id, near: 0.55, at: local(m, o) }));
  const foot = flights[0], head = voids[0], front = outer(low).find((o) => o.id !== 'm1-e1' || !hallRoom), climbX = foot.direction[1] === 'x', out = foot.direction[0] === '+' ? -1 : 1;
  const footGoal = { id: 'stair foot', near: 0.45, at: climbX ? [foot.position_m[0] + out * foot.size_m[0] / 2, foot.position_m[1]] : [foot.position_m[0], foot.position_m[1] + out * foot.size_m[1] / 2] };
  const start = hallRoom ? [front.at[0], front.at[1] + 0.5] : [front.at[0] - 0.5, front.at[1]];
  const blocked = [...walk(low, start, [...doorAt(low), ...(hallRoom ? [] : [footGoal])]), ...walk(high, [head.position_m[0] + head.size_m[0] / 2 + R, head.position_m[1]], [...doorAt(high), ...outer(high)])];
  if (hallRoom) {
    const link = c.connections.find((k) => k.id === hallRoom.connection), entry = Model.hallWalls(link).flatMap((w) => w.openings.filter((o) => o.type === 'door').map((o) => { const q = w.strip(o.position_m, o.position_m); return toLocal(low, [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2]); }))[0];
    blocked.push(...walk(low, [entry[0] + 0.7, entry[1]], [footGoal, { id: 'door to the house', near: 0.9, at: front.at }], true));
  }
  ok(!blocked.length, `${c.id}: a clear 0.84 m route reaches the stair and every door on both floors${blocked.length ? ', but not ' + blocked.join(', ') : ''}`);
  list.filter((f) => f.type === 'counter').forEach((f) => { const b = box(f), over = treads.filter((t) => t.f.direction[1] === 'x' && t.mid[0] > b[0] && t.mid[0] < b[1] && t.f.position_m[1] < 0 && hit(box(t.f), b)); if (over.length) ok(Math.min(...over.map((t) => t.top)) - 0.4 - 0.9 > 0.4, `${c.id}: the counter has clear space under the stair`); });
}
section('Thicker insulation in the six homes');
for (const c of selectedHomes) {
  const added = c.envelope.layers.filter((l) => !['structure', 'air/vapour'].includes(l.role)).reduce((t, l) => t + l.thickness_mm, 0);
  ok(c.modules.every((m) => near(Energy.skinOf(m) * 1000, added, 0.5)), `${c.id}: the drawn wall reaches as far as its recorded layers (${added} mm)`);
  ok(c.foundation.clearance_m === 0.6 && c.modules.filter((m) => m.storey === 0).every((m) => m.elevation_m === 0.6), `${c.id}: the floor height, and so the ramp length, is unchanged`);
  ok(Model.validateGeometry(c).warnings.some((w) => w.code === 'foundation-clearance'), `${c.id}: the reduced space under the floor is reported, not hidden`);
  ok(!c.modules.some((a, i) => c.modules.slice(i + 1).some((b) => a.storey === b.storey && Model.overlapArea(Energy.skinCorners(a), Energy.skinCorners(b)) > 0.001)), `${c.id}: finished walls of neighbouring containers do not overlap`);
  ok(!Model.externalStairParts(c).some((s) => s.kind === 'flight' && c.modules.some((m) => Model.overlapArea(s.poly, Energy.skinCorners(m)) > 0.01)), `${c.id}: outside stairs clear the finished walls`);
  const terrace = (Model.roofGeometry(c).segments || []).find((g) => g.terrace);
  if (terrace) ok(terrace.top_m <= c.modules[1].elevation_m && c.modules[1].elevation_m - terrace.top_m < 0.03, `${c.id}: the lower roof finishes just below the upper floor`);
}
for (const page of ['compare', 'heat-pumps', 'editor']) {
  const html = fs.readFileSync(new URL(`../site/design-lab/${page}/index.html`, import.meta.url), 'utf8');
  const energyAt = html.indexOf('js/design-energy.js'), modelAt = html.indexOf('js/design-model.js');
  ok(energyAt > 0 && energyAt < modelAt, `${page}: the page loads the energy module before the model that needs it`);
}
section('Battery, heat pump and electrical panel');
{
  const box = (pts) => [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))];
  const gap = (a, b) => Math.hypot(Math.max(0, a[0] - b[1], b[0] - a[1]), Math.max(0, a[2] - b[3], b[2] - a[3]));
  /* The outlines are square to the axes in all six homes, so boxes are exact. */
  const apart = (a, b) => gap(a, b) > 0 || Math.min(a[1], b[1]) - Math.max(a[0], b[0]) < 0.01 || Math.min(a[3], b[3]) - Math.max(a[2], b[2]) < 0.01;
  for (const c of data.concepts.filter((x) => x.role === 'hamlet-selected')) {
    const items = Model.serviceBoxes(c), batteries = items.filter((x) => x.type === 'battery-cupboard'), pump = items.filter((x) => x.type === 'heat-pump-unit');
    ok(pump.length === 1 && batteries.length >= 1 && batteries.filter((x) => x.inverter).length === 1, `${c.id}: one heat pump, one inverter and at least one battery are placed`);
    ok(near(batteries.reduce((t, x) => t + x.battery_kwh, 0), c.energy.battery.nominal_kwh, 0.01), `${c.id}: the cupboards hold the battery in the energy model`);
    ok(batteries.every((x) => x.battery_kwh <= 20), `${c.id}: no battery is over 20 kWh`);
    ok(batteries.every((x, i) => batteries.slice(i + 1).every((y) => gap(box(x.corners), box(y.corners)) >= 1)), `${c.id}: batteries are at least 1 m apart`);
    /* Every ground-floor door and window, measured from the cupboard along and across the walls. */
    const holes = c.modules.filter((m) => !m.storey).flatMap((m) => m.openings.map((o) => { const a = o.position_m - o.width_m / 2; return { id: `${m.id}-${o.id}`, at: box(Model.deckCorners(m, { face: o.face, start_m: a, length_m: o.width_m, depth_m: 0 }, { projection_m: 0.05 })) }; }))
      .concat(c.connections.flatMap((k) => Model.hallWalls(k).flatMap((w) => w.openings.map((o) => ({ id: `${k.id}-${o.id}`, at: box(w.strip(o.position_m - o.width_m / 2, o.position_m + o.width_m / 2)) })))));
    const close = batteries.flatMap((b) => holes.filter((h) => gap(box(b.corners), h.at) < 0.995).map((h) => h.id));
    ok(!close.length, `${c.id}: each battery is at least 1 m from doors and windows${close.length ? ' (too close: ' + close.join(', ') + ')' : ''}`);
    const outside = [...c.porches.map((p) => box(Model.porchCorners(Model.moduleById(c, p.module), p))), ...c.decks.map((k) => { const p = c.porches.find((x) => x.id === k.porch); return box(Model.deckCorners(Model.moduleById(c, p.module), p, k)); }), ...Model.externalStairParts(c).map((x) => box(x.poly)), ...c.connections.map((k) => box(Model.connectionCorners(k)))];
    ok(items.every((x) => outside.every((o) => apart(box(x.corners), o) && apart(box(x.front), o))), `${c.id}: the equipment and the space in front are clear of porches, decks, stairs and joins`);
    ok(items.every((x, i) => items.slice(i + 1).every((y) => apart(box(x.corners), box(y.corners)) && apart(box(x.front), box(y.corners)))), `${c.id}: no unit blocks another`);
    ok(pump[0].bottom_m >= 0.75, `${c.id}: the heat pump is held above the snow`);

    const room = Object.fromEntries(c.interior.rooms.map((r) => [r.id, r])), panels = c.interior.fixtures.filter((f) => f.type === 'electrical-panel');
    ok(panels.length === 1 && !/bathroom|sleeping/.test(room[panels[0].room].type), `${c.id}: one electrical panel, not in a bathroom or bedroom`);
    const f = panels[0], here = room[f.room], poly = box(here.polygon), long = f.size_m[0] > f.size_m[1] ? 0 : 1, across = 1 - long, mid = (poly[across * 2] + poly[across * 2 + 1]) / 2, dir = f.position_m[across] < mid ? 1 : -1;
    const from = f.position_m[across] + dir * f.size_m[across] / 2, reach = [from, from + dir].sort((a, b) => a - b), wide = [f.position_m[long] - 0.38, f.position_m[long] + 0.38];
    const space = long ? [...reach, ...wide] : [...wide, ...reach];
    const inWay = c.interior.fixtures.filter((x) => x !== f && room[x.room].module === here.module && !apart(space, [x.position_m[0] - x.size_m[0] / 2, x.position_m[0] + x.size_m[0] / 2, x.position_m[1] - x.size_m[1] / 2, x.position_m[1] + x.size_m[1] / 2])).map((x) => x.id)
      .concat(c.interior.partitions.filter((p) => p.module === here.module && !apart(space, [Math.min(p.from[0], p.to[0]) - 0.05, Math.max(p.from[0], p.to[0]) + 0.05, Math.min(p.from[1], p.to[1]) - 0.05, Math.max(p.from[1], p.to[1]) + 0.05])).map((p) => p.id));
    ok(!inWay.length, `${c.id}: 1 m of clear floor in front of the electrical panel${inWay.length ? ' (in the way: ' + inWay.join(', ') + ')' : ''}`);
    /* Wall equipment must hang on wall, not across a window or door. */
    const m = (id) => c.modules.find((x) => x.id === room[id].module), half = (id) => [m(id).nominal.length_m / 2, m(id).nominal.width_m / 2];
    const over = c.interior.fixtures.filter((x) => /^electric/.test(x.type)).filter((x) => { const k = x.size_m[0] > x.size_m[1] ? 0 : 1, h = half(x.room), wall = k ? (x.position_m[0] > 0 ? 'east' : 'west') : (x.position_m[1] > 0 ? 'south' : 'north'); return h[1 - k] - Math.abs(x.position_m[1 - k]) < 0.25 && m(x.room).openings.some((o) => o.face === wall && Math.abs(o.position_m - h[k] - x.position_m[k]) < (o.width_m + x.size_m[k]) / 2 && !(o.type === 'window' && o.sill_m >= 0.7 && x.type === 'electric-heater')); }).map((x) => x.id);
    ok(!over.length, `${c.id}: panels and electric heaters hang on solid wall${over.length ? ' (over an opening: ' + over.join(', ') + ')' : ''}`);
  }
}

section('CAD files for the six homes');
const { homeCadFiles } = await import('./lib/home-cad-files.mjs');
const { homeElements } = await import('./lib/home-cad.mjs');
const { inflateRawSync } = await import('node:zlib');
const CAD_NAMES = { 'hamlet-woodland-cottage': 'cedar', 'hamlet-offset-stack': 'birch', 'hamlet-courtyard-residence': 'pine', 'hamlet-cross-stacked-retreat': 'moss', 'hamlet-accessible-garden-home': 'fern', 'hamlet-solar-studio-stack': 'juniper' };
for (const c of selectedHomes) {
  const slug = CAD_NAMES[c.id], dir = new URL(`../models/homes/${slug}/`, import.meta.url), loose = Object.fromEntries(fs.readdirSync(dir).map((f) => [f, fs.readFileSync(new URL(f, dir))]));
  const zip = fs.readFileSync(new URL(`../site/models/homes/${slug}-cad.zip`, import.meta.url));
  let at = 0; const packed = {};
  while (zip.readUInt32LE(at) === 0x04034b50) { const size = zip.readUInt32LE(at + 18), n = zip.readUInt16LE(at + 26), start = at + 30 + n; packed[zip.toString('utf8', at + 30, start)] = inflateRawSync(zip.subarray(start, start + size)); at = start + size; }
  ok(Object.keys(packed).length === c.levels.length + 2 && Object.keys(packed).sort().join() === Object.keys(loose).sort().join() && Object.entries(packed).every(([k, v]) => v.equals(loose[k])), `${slug}: the ZIP holds the same files as models/homes`);
  const ifc = loose[`${slug}.ifc`].toString(), rows = [...ifc.matchAll(/^#(\d+)=([A-Z0-9]+)\((.*)\);$/gm)], ids = new Set(rows.map((r) => r[1]));
  ok(rows.every((r) => [...r[3].replace(/'(?:[^']|'')*'/g, '').matchAll(/#(\d+)/g)].every((x) => ids.has(x[1]) && Number(x[1]) < Number(r[1]))), `${slug}: every reference in the IFC file points to an earlier line`);
  const guids = rows.map((r) => (r[3].match(/^'([0-9A-Za-z_$]{22})',\$/) || [])[1]).filter(Boolean);
  ok(guids.length > 100 && new Set(guids).size === guids.length && guids.every((x) => /^[0-3]/.test(x)), `${slug}: ${guids.length} IFC ids are valid and unique`);
  const layerRefs = rows.filter((r) => r[2] === 'IFCMATERIALLAYERSET').flatMap((r) => [...r[3].matchAll(/#(\d+)/g)].map((x) => x[1]));
  ok(layerRefs.length > 0 && new Set(layerRefs).size === layerRefs.length, `${slug}: each material layer belongs to one layer set`);
  const count = (t) => rows.filter((r) => r[2] === t).length, openings = [...c.modules, ...c.connections].flatMap((m) => m.openings || []), hallWalls = c.connections.flatMap((k) => Model.hallWalls(k));
  const ends = c.interior.partitions.filter((p) => atOpening(c.modules.find((m) => m.id === p.module), p)).map((p) => p.id);
  const roomDoors = c.interior.doors.filter((x) => !ends.includes(x.partition)).length;
  ok(count('IFCWINDOW') === openings.filter((o) => o.type === 'window').length, `${slug}: every window is in the IFC model`);
  ok(count('IFCDOOR') === openings.filter((o) => /door/.test(o.type)).length + c.interior.doors.length, `${slug}: every door is in the IFC model`);
  ok(count('IFCRELVOIDSELEMENT') === openings.length + roomDoors + c.interior.fixtures.filter((f) => f.type === 'stair-void').length, `${slug}: every opening cuts a wall or floor`);
  ok(count('IFCSPACE') === c.interior.rooms.length + c.connections.filter((k) => k.glazed).length, `${slug}: every room is in the IFC model`);
  ok(/Not for construction/.test(ifc) && /CC BY-SA 4.0/.test(ifc), `${slug}: the IFC file carries its warning and licence`);
  const home = homeElements(c), walls = home.elements.filter((e) => /-wall-/.test(e.id));
  ok(walls.length === c.modules.length * 4 + hallWalls.length && walls.every((w) => near(w.layers.reduce((t, l) => t + l.thickness_mm, 0) / 1000, w.thickness, 1e-6)), `${slug}: wall layers add up to the wall thickness`);
  ok(home.elements.every((e) => e.openings.every((o) => e.length == null || (o.x - o.width / 2 > -0.001 && o.x + o.width / 2 < e.length + 0.001 && o.sill + o.height <= e.height))), `${slug}: every opening fits inside its wall`);
  const rise = home.elements.filter((e) => e.cls === 'IfcStairFlight' && !e.external);
  if (rise.length) ok(near(Math.max(...rise.flatMap((e) => e.items[0].profile.map((p) => p[1]))) + (home.stairRise.fixed ? rise[0].attrs.riser : 0), c.modules[1].elevation_m - c.modules[0].elevation_m, 0.002), `${slug}: the modelled inside stair reaches the upper floor`);
  const cupboards = c.services.items.filter((x) => x.type === 'battery-cupboard').length;
  ok(count('IFCELECTRICFLOWSTORAGEDEVICE') === cupboards && count('IFCTRANSFORMER') === 1 && count('IFCUNITARYEQUIPMENT') === 1 && count('IFCELECTRICDISTRIBUTIONBOARD') === 1, `${slug}: battery, inverter, heat pump and electrical panel are in the IFC model`);
  ok(/A-POWR/.test(loose[Object.keys(loose).find((k) => k.endsWith('.dxf'))].toString()), `${slug}: the power equipment is in the floor plan file`);
  const plans = Object.keys(loose).filter((k) => k.endsWith('.dxf'));
  ok(plans.length === c.levels.length, `${slug}: one DXF plan per floor`);
  for (const p of plans) {
    const lines = loose[p].toString('latin1').split('\r\n'), pairs = []; for (let i = 0; i + 1 < lines.length; i += 2) pairs.push([Number(lines[i]), lines[i + 1]]);
    const layers = new Set(); pairs.forEach(([k, v], i) => { if (k === 2 && pairs[i - 1][1] === 'LAYER') layers.add(v); });
    ok(pairs.every(([k]) => Number.isInteger(k)) && pairs.at(-1)[1] === 'EOF' && pairs.filter(([k]) => k === 8).every(([, v]) => layers.has(v)), `${p}: valid pairs, and every layer is declared`);
    const names = c.interior.rooms.filter((r) => c.modules.find((m) => m.id === r.module).storey === (/upper/.test(p) ? 1 : 0)).map((r) => r.name);
    ok(names.every((x) => pairs.some(([k, v]) => k === 1 && v === x)), `${p}: names every room on that floor`);
  }
  ok(homeCadFiles(c, { slug, title: 'x' }).zip.equals(homeCadFiles(c, { slug, title: 'x' }).zip), `${slug}: building twice gives the same file`);
}
const plainModule = data.concepts.find((c) => c.role !== 'hamlet-selected').modules[0];
ok(Energy.skinOf(plainModule) === 0 && Energy.roofLift(plainModule) === 0, 'other concepts keep their earlier drawings');
const offsetInterior = selectedHomes.find((c) => c.id === 'hamlet-woodland-cottage').interior;
ok(offsetInterior.rooms.length === 5 && offsetInterior.doors.length === 3 && offsetInterior.fixtures.length >= 5, 'Woodland Cottage has rooms, doors and fixtures');
const eHome = selectedHomes.find((c) => c.id === 'hamlet-accessible-garden-home');
const eV = Interior.validate(eHome);
ok(eV.invalid.length === 0 && !eV.unresolved.some((i) => i.code === 'bathroom-turning-circle') && eHome.access.target === 'accessible', 'Accessible Garden Home has a modeled accessible bathroom because it is the accessible design target');
const eAccess = Interior.accessibilityEvidence(eHome);
ok(eAccess.classification === 'potentially-adaptable' && eAccess.bathroomTurningCircle, 'Accessible Garden Home has a modeled turning circle but remains potentially adaptable pending path and professional review');
const nonAccessibleHome = selectedHomes.find((c) => c.id === 'hamlet-offset-stack');
ok(nonAccessibleHome.access.target === 'not-required' && !Interior.validate(nonAccessibleHome).unresolved.some((i) => i.code === 'bathroom-turning-circle'), 'a non-accessible home is not failed for lacking an accessible bathroom');
const notRequired = clone(nonAccessibleHome); notRequired.access.target = 'not-required';
ok(Model.accessibilityProfile(notRequired).classification === 'accessibility-not-required', 'a home with no accessibility target is not assessed against accessible-washroom requirements');
const overclaim = clone(eHome); overclaim.access.classification = 'fully-accessible-single-storey';
ok(Model.accessibilityProfile(overclaim).classification !== 'fully-accessible-single-storey', 'a manually supplied fully-accessible classification cannot override missing interior evidence');
const zoneSource = clone(data.concepts.find((c) => c.id === 'hamlet-woodland-cottage'));
delete zoneSource.interior;
const interiorMigrated = Interior.migrate(zoneSource);
ok(interiorMigrated.report.ok && interiorMigrated.design.interior.rooms.length > 0 && interiorMigrated.design.interior.status === 'provisional', 'room bands migrate to a provisional interior');
ok(interiorMigrated.design.interior.rooms.every((r) => r.provenance === 'inferred-from-zone' && r.sourceZoneId) && interiorMigrated.design.interior.partitions.length === 0 && interiorMigrated.design.interior.doors.length === 0, 'migration preserves source zone ids and does not invent partitions or doors');
ok(interiorMigrated.report.preserved.indexOf('source zone ids') >= 0 && interiorMigrated.report.unmapped.indexOf('partitions were not present') >= 0, 'migration report records preserved and unmapped data');
ok(zoneSource.interior === undefined, 'migration does not mutate the source object in place');
const badRoom = clone(selectedHomes.find((c) => c.id === 'hamlet-woodland-cottage')); badRoom.interior.rooms[0].polygon = [[99, 99], [100, 99], [100, 100], [99, 100]];
ok(Interior.validate(badRoom).invalid.some((i) => i.code === 'room-bounds'), 'a room outside the clear interior is rejected');
const overlapRoom = clone(selectedHomes.find((c) => c.id === 'hamlet-woodland-cottage')); overlapRoom.interior.rooms[1].polygon = clone(overlapRoom.interior.rooms[0].polygon);
ok(Interior.validate(overlapRoom).invalid.some((i) => i.code === 'room-overlap'), 'overlapping rooms are rejected');
const badFixture = clone(selectedHomes.find((c) => c.id === 'hamlet-woodland-cottage')); badFixture.interior.fixtures[0].position_m = [99, 99];
ok(Interior.validate(badFixture).invalid.some((i) => i.code === 'fixture-outside-room'), 'a fixture outside its room is rejected');
const badDoor = clone(selectedHomes.find((c) => c.id === 'hamlet-woodland-cottage')); badDoor.interior.doors[0].partition = 'missing';
ok(Interior.validate(badDoor).invalid.some((i) => i.code === 'door-partition'), 'a door without a partition is rejected');
const movedRoom = clone(selectedHomes.find((c) => c.id === 'hamlet-woodland-cottage')); movedRoom.interior.rooms[0].polygon = Interior.rectPolygon(-3, 0, 2, 1.8);
ok(Interior.planSVG(movedRoom, { idPrefix: 'moved' }) !== Interior.planSVG(selectedHomes.find((c) => c.id === 'hamlet-offset-stack'), { idPrefix: 'moved' }), 'moving a room changes the interior plan');
const interiorRoundTrip = JSON.parse(JSON.stringify(selectedHomes.find((c) => c.id === 'hamlet-offset-stack')));
ok(JSON.stringify(interiorRoundTrip.interior) === JSON.stringify(selectedHomes.find((c) => c.id === 'hamlet-offset-stack').interior) && Schema.validateSchema(interiorRoundTrip).ok, 'interior JSON survives a round trip and still validates');
const interiorScene = Illustration.sceneSpec(selectedHomes.find((c) => c.id === 'hamlet-woodland-cottage'), Illustration.defaultConfig(selectedHomes.find((c) => c.id === 'hamlet-woodland-cottage')), siteData);
ok(interiorScene.interior.rooms.length === 5 && interiorScene.capabilities.interiorIllustrationPrompt && interiorScene.capabilities.interiorPerspective === false, 'illustration scene exposes interior rooms and a detailed prompt without claiming perspective');
ok(/Bathroom/.test(interiorScene.interiorPrompt.text) && /no interior camera/i.test(interiorScene.interiorPrompt.text), 'interior prompt uses rooms and states the camera limitation');
ok(interiorScene.interior.validation.invalid.length === 0 && interiorScene.validation.ok, 'illustration scene validation includes the interior model');
const interiorManifest = JSON.parse(read(`site/design-lab/illustration/${selectedHomes[1].id}/manifest.json`));
ok(interiorManifest.artifacts.some((a) => a.path === 'interior.md') && (interiorManifest.sharedArtifacts || []).some((a) => /interior-plan\.svg$/.test(a.path)), 'package manifest tracks the published interior prompt and the shared interior drawing');
const designHashBefore = Illustration.designHash(selectedHomes[1]);
const changedInterior = clone(selectedHomes[1]); changedInterior.interior.rooms[0].polygon = Interior.rectPolygon(-3, 0, 2, 1.8);
ok(Illustration.designHash(changedInterior) !== designHashBefore, 'interior geometry changes invalidate the design hash');
const styleOnly = Illustration.defaultConfig(selectedHomes[1]); styleOnly.presentation.style = 'neutral-material-study';
ok(Illustration.presentationHash(styleOnly) !== Illustration.presentationHash(Illustration.defaultConfig(selectedHomes[1])) && Illustration.designHash(selectedHomes[1]) === designHashBefore, 'presentation changes do not change the architectural design hash');

const waterHomes = selectedHomes;
ok(waterHomes.every((c) => c.water && c.water.schema === 'containers-hamlet-water/v1' && c.water.status === 'conceptual'), 'all selected homes carry an explicit conceptual water schema');
ok(waterHomes.every((c) => c.water.treatment.potable === false && c.water.fireReserve.separate === true && c.water.fireReserve.verified === false && c.water.storage.volume_L === null), 'rainwater is non-potable, unsized, and the fire reserve is separate and unverified');
ok(waterHomes.every((c) => c.fire && c.fire.water_access === false && c.fire.noncombustible_deck === false), 'existing fire data still records unconfirmed fire water and a noncombustible-deck gap');
const waterScene = Illustration.sceneSpec(waterHomes.find((c) => c.id === 'hamlet-woodland-cottage'), Illustration.defaultConfig(waterHomes.find((c) => c.id === 'hamlet-woodland-cottage')), siteData);
ok(waterScene.services && waterScene.services.fire && waterScene.services.water, 'illustration scene exposes fire and water services');
ok(/Fire and water services/.test(waterScene.prompt.text) && /Do not depict a single rain barrel as a complete system/.test(waterScene.prompt.text), 'generated prompt states the rainwater/fire-water limits');
ok(/single rain barrel presented as a complete system/.test(waterScene.negativePrompt.text) && /confirmed hydrant/.test(waterScene.negativePrompt.text), 'negative prompt rejects decorative rain barrels and unverified hydrants');
ok(waterScene.unresolved.some((u) => u.code === 'fire-water-not-verified') && waterScene.unresolved.some((u) => u.code === 'combustible-deck') && waterScene.unresolved.some((u) => u.code === 'fire-water-access-unconfirmed'), 'scene reports fire-water verification and combustible deck/access gaps');
const woodlandArch = read('site/design-lab/architecture/hamlet-woodland-cottage/index.html');
ok(/Fire and water services/.test(woodlandArch) && /a daily tank is not a fire reserve/.test(woodlandArch) && /No building separation/.test(woodlandArch), 'architecture page carries the fire and water service schedule and limits');
ok(exists(`site/design-lab/illustration/hamlet-woodland-cottage/prompt.md`) && /Fire and water services/.test(read(`site/design-lab/illustration/hamlet-woodland-cottage/prompt.md`)), 'published illustration prompt includes the fire/water limits');

const homesPublic = JSON.parse(read('site/data/homes.json'));
ok(homesPublic.design_lab_reconciliation.length === 7, 'site reconciliation covers the six selected homes and the lodge');
ok(homesPublic.design_lab_reconciliation.filter((r) => r.storeys === 1).length === 4 && homesPublic.design_lab_reconciliation.filter((r) => r.storeys === 2).length === 3, 'site reconciliation includes single-storey and two-storey selected homes');
ok(homesPublic.design_lab_reconciliation.some((r) => r.conflicts.length > 0), 'site reconciliation records at least one unresolved placement conflict');
ok(homesPublic.design_lab_reconciliation.every((r) => r.site_footprint_m2 != null && r.design_footprint_m2 > 0 && Number.isFinite(r.clearance_margin_m)), 'site reconciliation records both footprints and the clearing margin');
ok(homesPublic.design_lab_reconciliation.every((r) => Array.isArray(r.module_footprints) && r.module_footprints.length > 0 && r.module_footprints.every((m) => m.polygon.length === 4)), 'site reconciliation carries each selected module footprint in site coordinates');
const sitePage = read('site/design-lab/residences/index.html');
ok(/Site and residence reconciliation/.test(sitePage) && /site-reconciliation-table/.test(sitePage) && /phase-3-site-reconciliation/.test(sitePage), 'residences page publishes the site reconciliation table and note');

section('Illustration pipeline');
const hamletHomes = data.concepts.filter((c) => c.role === 'hamlet-selected');
ok(hamletHomes.length === 6, 'illustration pipeline has six hamlet residences');
const discrepancyReport = JSON.parse(read('data/illustration-discrepancies.json'));
ok(discrepancyReport.schema === 'containers-hamlet-illustration-discrepancies/v1' && discrepancyReport.items.length >= 8, 'machine-readable discrepancy report is present');
for (const c of hamletHomes) {
  const config = Illustration.defaultConfig(c);
  const cfg = Illustration.validateConfig(config);
  ok(cfg.ok, `${c.id}: default illustration configuration validates`);
  const scene = Illustration.sceneSpec(c, config, siteData);
  ok(scene.schema === Illustration.SCENE_SCHEMA && scene.designId === c.id, `${c.id}: scene has the canonical design identity`);
  ok(scene.validation.ok, `${c.id}: scene consistency validation passes${scene.validation.errors.join('; ')}`);
  ok(scene.designHash === Illustration.designHash(c), `${c.id}: scene records the design hash`);
  ok(scene.building.storeys === c.levels.length && scene.building.moduleCount === c.modules.length, `${c.id}: scene storey and module counts match the model`);
  ok(scene.building.roofType === c.roof_form.type && scene.building.roofPitch_deg === c.roof_form.pitch_deg, `${c.id}: scene roof matches the model`);
  ok(scene.requiredElements.length === c.modules.length && c.modules.every((m) => scene.requiredElements.some((x) => x.sourceId === m.id)), `${c.id}: scene includes every module`);
  ok(scene.openings.length === c.modules.reduce((t, m) => t + m.openings.length, 0), `${c.id}: scene includes every opening`);
  ok(scene.capabilities.interiorPerspective === false && scene.capabilities.roomZonePlan === true, `${c.id}: interior perspective is not overclaimed`);
  ok(scene.unresolved.some((u) => u.code === 'interior-partitions'), `${c.id}: room-zone limitation is explicit`);
  ok(scene.prompt.text.includes(c.name) && scene.prompt.text.includes(String(scene.building.storeys)), `${c.id}: prompt uses the current name and storey count`);
  ok(/do not add or remove storeys/i.test(scene.prompt.text) && /not a construction drawing/i.test(scene.prompt.text), `${c.id}: prompt carries explicit geometric and authority restrictions`);
  ok(scene.negativePrompt.groups.length >= 5, `${c.id}: negative prompt separates contradiction categories`);
  ok(scene.description.text.includes(c.name) && /Architectural facts/.test(scene.description.text), `${c.id}: description is structured and generated`);
  ok(exists(`site/design-lab/illustration/${c.id}/prompt.md`) && exists(`site/design-lab/illustration/${c.id}/scene.json`) && exists(`site/design-lab/illustration/${c.id}/manifest.json`), `${c.id}: illustration package files exist`);
  const pkgManifest = JSON.parse(read(`site/design-lab/illustration/${c.id}/manifest.json`));
  ok(pkgManifest.designId === c.id && pkgManifest.designHash === scene.designHash && pkgManifest.sceneHash === Illustration.sceneHash(scene), `${c.id}: package manifest hashes match the scene`);
  ok(pkgManifest.artifacts.every((a) => a.hash && a.dependencies && a.path) && pkgManifest.artifacts.every((a) => exists(`site/design-lab/illustration/${c.id}/${a.path}`)) && pkgManifest.artifacts.length === 7, `${c.id}: published manifest artifacts exist, have hashes and dependencies`);
  ok(Array.isArray(pkgManifest.sharedArtifacts) && pkgManifest.sharedArtifacts.length === 9 && pkgManifest.sharedArtifacts.every((a) => a.hash && a.path && exists(`site/design-lab/illustration/${c.id}/${a.path}`)), `${c.id}: manifest records the nine shared drawings and references`);
  const schematicPlan = Model.containerSchematicSVG(c, { idPrefix: 'test-schematic-' + c.id });
  const schematicElevation = Model.containerSchematicSVG(c, { idPrefix: 'test-schematic-elev-' + c.id, mode: 'elevation' });
  ok(schematicPlan === Model.containerSchematicSVG(c, { idPrefix: 'test-schematic-' + c.id }) && /role="img"/.test(schematicPlan) && /<title id=/.test(schematicPlan) && /<desc id=/.test(schematicPlan) && /data-schematic="plan"/.test(schematicPlan), `${c.id}: container block plan is deterministic and accessible`);
  ok(/data-schematic="elevation"/.test(schematicElevation) && /upper module/i.test(schematicElevation), `${c.id}: container block elevation distinguishes upper modules by hatch and dash`);
  const roofPlan = Model.roofPlanSVG(c, { idPrefix: 'test-roof-plan-' + c.id });
  ok(roofPlan === Model.roofPlanSVG(c, { idPrefix: 'test-roof-plan-' + c.id }) && /role="img"/.test(roofPlan) && /roof plan/i.test(roofPlan) && /data-drawing="roof-plan"/.test(roofPlan), `${c.id}: roof plan is deterministic and accessible`);
  const ref = Model.renderReference(c, { view: 'site-facing', rotationDeg: scene.camera.renderRotationDeg, idPrefix: 'test-scene-ref-' + c.id });
  ok(ref === Model.renderReference(c, { view: 'site-facing', rotationDeg: scene.camera.renderRotationDeg, idPrefix: 'test-scene-ref-' + c.id }) && /role="img"/.test(ref) && /<desc id=/.test(ref), `${c.id}: site-facing reference is deterministic and accessible`);
  ok(exists(`site/design-lab/views/${c.id}-container-layout.svg`) && exists(`site/design-lab/views/${c.id}-roof-plan.svg`) && exists(`site/design-lab/views/${c.id}-site-facing.svg`), `${c.id}: schematic, roof and reference SVGs are published`);
  const page = read(`site/design-lab/architecture/${c.id}/index.html`);
  ok(/Container block plan/.test(page) && /Roof plan/.test(page) && /Site-facing reference/.test(page), `${c.id}: architecture page includes the schematic, roof plan and reference`);
}
const illCottage = hamletHomes.find((c) => c.id === 'hamlet-woodland-cottage');
const illOffset = hamletHomes.find((c) => c.id === 'hamlet-offset-stack');
const illCourtyard = hamletHomes.find((c) => c.id === 'hamlet-courtyard-residence');
const illCross = hamletHomes.find((c) => c.id === 'hamlet-cross-stacked-retreat');
const illAccessible = hamletHomes.find((c) => c.id === 'hamlet-accessible-garden-home');
const illSolar = hamletHomes.find((c) => c.id === 'hamlet-solar-studio-stack');
const illCottageScene = Illustration.sceneSpec(illCottage, Illustration.defaultConfig(illCottage), siteData);
const illOffsetScene = Illustration.sceneSpec(illOffset, Illustration.defaultConfig(illOffset), siteData);
const illCourtyardScene = Illustration.sceneSpec(illCourtyard, Illustration.defaultConfig(illCourtyard), siteData);
const illCrossScene = Illustration.sceneSpec(illCross, Illustration.defaultConfig(illCross), siteData);
const illAccessibleScene = Illustration.sceneSpec(illAccessible, Illustration.defaultConfig(illAccessible), siteData);
const illSolarScene = Illustration.sceneSpec(illSolar, Illustration.defaultConfig(illSolar), siteData);
ok(illCottageScene.environment.siteName === 'Cabin A' && illOffsetScene.environment.siteName === 'Cabin B' && illCourtyardScene.environment.siteName === 'Cabin C' && illCrossScene.environment.siteName === 'Cabin D' && illAccessibleScene.environment.siteName === 'Cabin E' && illSolarScene.environment.siteName === 'Cabin F', 'the six homes use their assigned site views');
ok(near(illCottageScene.camera.azimuth_deg, (245 + 35) % 360, 0.2) && near(illOffsetScene.camera.azimuth_deg, (138 + 35) % 360, 0.2), 'camera azimuth is a world bearing from the site principal view');
ok(illOffsetScene.outdoor.some((o) => o.type === 'terrace' && o.module === 'm1') && illOffset.modules[1].openings.some((o) => o.type === 'door' && o.face === 'west'), 'Offset Stack records a roof terrace on the lower module, reached by an upper door');
ok(!illOffsetScene.unresolved.some((u) => u.code === 'unmodeled-balcony' || u.code === 'balcony-access') && illOffsetScene.building.storeys === 2, 'Offset Stack is two-storey and no longer has an upper balcony without a door');
ok(illCourtyardScene.building.moduleTypes.every((t) => t === '40ft'), 'Courtyard Residence is described as two 40-foot modules');
ok(illCross.modules[1].openings.filter((o) => o.type !== 'window').every((o) => { const mid = [0, 1].map((k) => Model.openingSegment(illCross.modules[1], o).reduce((t, p) => t + p[k] / 2, 0) + Model.faceNormalWorld(illCross.modules[1], o.face)[k] * Energy.skinOf(illCross.modules[1])); return Model.externalStairParts(illCross).some((s) => s.kind === 'landing' && Math.abs(s.z[0] - Model.moduleBase(illCross.modules[1])) < 0.05 && Math.hypot(mid[0] - (s.poly[0][0] + s.poly[2][0]) / 2, mid[1] - (s.poly[0][1] + s.poly[2][1]) / 2) < 0.7); }) && illCrossScene.unresolved.some((u) => u.code === 'interior-ceiling') && illCrossScene.building.storeys === 2, 'Cross-Stacked Retreat is two-storey, has no upper door that opens onto nothing, and keeps its butterfly-ceiling limitation explicit');
ok(!/fully accessible/i.test(illAccessibleScene.prompt.text) && illAccessibleScene.interior.accessibilityEvidence.bathroomTurningCircle && !illAccessibleScene.interior.validation.unresolved.some((u) => u.code === 'bathroom-turning-circle'), 'Accessible Garden Home prompt does not claim full accessibility and its accessible bathroom is modeled');
ok(illSolarScene.building.installedPv === true && /installed PV array/i.test(illSolarScene.prompt.text), 'Solar Studio Stack prompt may show installed PV');
ok(illSolarScene.building.storeys === 2 && !illSolarScene.unresolved.some((u) => u.code === 'alternating-tread-stair'), 'Solar Studio Stack is two-storey and no longer has an alternating-tread stair');
ok(/path approach recorded as east/i.test(illCottageScene.prompt.text) && !/main south approach/i.test(illCottageScene.prompt.text), 'Woodland Cottage prompt records the east site path approach and does not call it the main approach');
ok(illCottageScene.unresolved.some((u) => u.code === 'site-approach'), 'Woodland Cottage site approach discrepancy is reported');
const cottageMoved = clone(illCottage); cottageMoved.modules[0].position_m = [1.2, 0.4];
ok(Illustration.designHash(cottageMoved) !== Illustration.designHash(illCottage), 'moving a module changes the design hash');
const cottageRoof = clone(illCottage); cottageRoof.roof_form.pitch_deg = 30;
ok(Illustration.designHash(cottageRoof) !== Illustration.designHash(illCottage), 'changing the roof pitch changes the design hash');
const styleConfig = Illustration.defaultConfig(illCottage); styleConfig.presentation.style = 'architectural-watercolour';
ok(Illustration.designHash(illCottage) === Illustration.designHash(illCottage) && Illustration.presentationHash(styleConfig) !== Illustration.presentationHash(Illustration.defaultConfig(illCottage)), 'presentation changes do not change the design hash');
const winterScene = Illustration.sceneSpec(illCottage, styleConfig, siteData);
ok(/architectural watercolour/i.test(winterScene.prompt.text) && winterScene.building.roofPitch_deg === illCottage.roof_form.pitch_deg, 'presentation changes affect the prompt but not the geometry facts');
const badConfig = Illustration.defaultConfig(illCottage); badConfig.view.type = 'not-a-view';
ok(!Illustration.validateConfig(badConfig).ok, 'unknown illustration views are rejected');
const badStyle = Illustration.defaultConfig(illCottage); badStyle.presentation.style = 'not-a-style';
ok(!Illustration.validateConfig(badStyle).ok, 'unknown illustration styles are rejected');
const userDesign = clone(illCottage); userDesign.id = 'user-custom-home'; userDesign.name = 'Custom Home';
const userScene = Illustration.sceneSpec(userDesign, Illustration.defaultConfig(userDesign), siteData);
ok(userScene.designId === 'user-custom-home' && /Custom Home/.test(userScene.prompt.text) && userScene.validation.ok, 'the prompt generator works for an arbitrary user design, not only the six homes');
const illManifest = Illustration.manifest(illCottageScene, illCottage, Illustration.artifactPlan(illCottageScene), '2026-11-22T00:00:00.000Z');
ok(illManifest.designId === illCottage.id && illManifest.generatorVersion === Illustration.GENERATOR_VERSION && illManifest.artifacts.length >= 8, 'package manifest records identity, generator and artifact plan');
ok(illManifest.limitations.some((l) => /interior/i.test(l)) && illManifest.limitations.some((l) => /interpretation/i.test(l)), 'manifest carries interior and interpretation limitations');
ok(Illustration.artifactPlan(illCottageScene).some((a) => a.path === 'prompts/exterior.md') && Illustration.artifactPlan(illCottageScene).some((a) => a.path === 'references/exterior-reference.svg'), 'ZIP artifact plan includes prompts and references');
ok(Illustration.publishedArtifactPlan().length === 7 && Illustration.publishedArtifactPlan().every((a) => !/\//.test(a.path)), 'published artifact plan lists the seven files that are actually written');
ok(Illustration.sharedArtifactPlan(illCottage).length === 9 && Illustration.sharedArtifactPlan(illCottage).every((a) => a.path.indexOf('../../views/') === 0), 'shared artifact plan points at the published views');
ok(exists('site/design-lab/illustration/index.html') && /Design once/.test(read('site/design-lab/illustration/index.html')), 'public illustration pipeline page is generated');

section('Privacy and remote assets');
const labCode = ['site/design-lab/editor/editor.js', 'site/js/design-schema.js', 'site/js/design-model.js', 'site/js/design-interior.js', 'site/js/design-illustration.js'].map(read).join('\n');
ok(!/fetch\(|XMLHttpRequest|sendBeacon|document\.cookie|localStorage|sessionStorage|geolocation|WebSocket/.test(labCode), 'Design Lab code makes no network requests or storage calls');
ok(!/https?:\/\//.test(labCode.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '')), 'Design Lab code has no remote endpoint');
ok(!/(latitude|longitude|"lat"\s*:|"lng"\s*:|geojson|\bkml\b|EPSG|UTM zone)/i.test(read('data/design-lab.json')), 'Design Lab data contains no real-world coordinates');

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
