#!/usr/bin/env node
// Browser checks with Playwright (Chromium) and axe-core:
// WCAG 2.2 A/AA rules in several states, keyboard access and focus visibility,
// reflow at 320 px, text spacing, reduced motion, dark mode, forced colours,
// no-JavaScript fallback, same-origin requests and working links.
//
//   npm install && node tools/browser-check.mjs [screenshot-dir]
//
// Set CHROMIUM_PATH to use a preinstalled Chromium. MIT licence.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site');
const SHOTS = process.argv[2] || null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

let failures = 0;
let passes = 0;
const ok = (cond, msg) => {
  if (cond) { passes++; console.log(`  ok   ${msg}`); } else { failures++; console.log(`  FAIL ${msg}`); }
  return cond;
};
const section = (t) => console.log(`\n${t}`);

/* ---------- tiny static server ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.obj': 'text/plain', '.mtl': 'text/plain' };
const log = [];
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  let file = path.join(SITE, url.endsWith('/') ? url + 'index.html' : url);
  if (!file.startsWith(SITE)) file = '';
  const found = file && fs.existsSync(file) && fs.statSync(file).isFile();
  log.push({ url, status: found ? 200 : 404 });
  if (!found) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});

async function open(url = '', options = {}) {
  if (typeof url === 'object') { options = url; url = ''; }
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...options });
  const page = await context.newPage();
  const errors = [];
  const foreign = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:')) foreign.push(r.url()); });
  await page.goto(BASE + url, { waitUntil: 'load' });
  return { context, page, errors, foreign };
}

async function axe(page, label) {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
  const r = await page.evaluate(() => window.axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    resultTypes: ['violations'],
  }));
  const detail = r.violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`).join('; ');
  ok(r.violations.length === 0, `${label}: axe-core finds no WCAG 2.2 A/AA violations${detail ? ' -> ' + detail : ''}`);
  const bp = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['best-practice'] }, resultTypes: ['violations'] }));
  bp.violations.forEach((v) => console.log(`       note (best practice) ${v.id}: ${v.nodes.length} node(s)`));
}

const shot = async (page, name, full = false) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: full }); };
const visible = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && e.offsetParent !== null && getComputedStyle(e).display !== 'none'; }, sel);

try {
  /* ------------------------------------------------------------ */
  section('Desktop, light scheme');
  let { context, page, errors, foreign } = await open();
  ok(errors.length === 0, `no console or script errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await axe(page, 'initial page');
  await shot(page, 'desktop-top');

  section('Keyboard: skip link and focus order');
  await page.keyboard.press('Tab');
  const skip = await page.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); return { cls: e.className, top: r.top, bottom: r.bottom }; });
  ok(skip.cls === 'skip' && skip.top >= 0 && skip.bottom <= 900, 'first Tab reaches a visible skip link');
  await page.keyboard.press('Enter');
  ok(await page.evaluate(() => document.activeElement.id === 'main'), 'skip link moves focus to main content');

  // Walk with reduced motion so focus scrolling is instant and positions can be measured.
  const walk = await open({ reducedMotion: 'reduce' });
  const stops = [];
  for (let i = 0; i < 400; i++) {
    await walk.page.keyboard.press('Tab');
    const info = await walk.page.evaluate((n) => {
      const e = document.activeElement;
      if (!e || e === document.body) return { body: true };
      if (!e.dataset.walk) e.dataset.walk = String(n);
      const cs = getComputedStyle(e);
      const lab = e.closest('label');
      const ls = lab ? getComputedStyle(lab) : null;
      const ring = (s) => s && s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2;
      const r = e.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + Math.min(r.height / 2, 20))));
      return {
        key: e.dataset.walk,
        label: `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''} "${(e.getAttribute('aria-label') || (lab ? lab.textContent : e.textContent) || e.value || '').trim().slice(0, 40)}"`,
        ring: ring(cs) || ring(ls),
        inView: r.bottom > 0 && r.top < innerHeight && r.width > 0 && r.height > 0,
        clear: !!hit && (hit === e || e.contains(hit) || hit.contains(e) || (lab && lab.contains(hit))),
      };
    }, i);
    if (info.body) continue;
    if (stops.length && info.key === stops[0].key) break;
    stops.push(info);
  }
  ok(stops.length > 40 && stops.length < 400, `Tab cycles through ${stops.length} stops and returns to the start (no keyboard trap)`);
  const noRing = stops.filter((s) => !s.ring);
  ok(noRing.length === 0, `every focus stop shows a visible focus indicator${noRing.length ? ': ' + noRing.map((s) => s.label).join(', ') : ''}`);
  const hidden = stops.filter((s) => !s.inView || !s.clear);
  ok(hidden.length === 0, `every focused element is scrolled into view and not obscured${hidden.length ? ': ' + hidden.map((s) => s.label).join(', ') : ''}`);
  await walk.context.close();

  section('Map page: keyboard and pointer');
  const map = await open('hamlet/');
  const mp = map.page;
  const detailsHeightBefore = await mp.evaluate(() => document.querySelector('#building-details').getBoundingClientRect().height);
  await mp.focus('[data-choice="c"]');
  await mp.keyboard.press('Space');
  ok(await mp.getAttribute('[data-choice="c"]', 'aria-pressed') === 'true', 'Space selects Cabin C (aria-pressed)');
  ok(/Cabin C, permanent home/.test(await mp.textContent('#selected')), 'the status message announces the selection');
  ok(await mp.evaluate(() => document.querySelector('#map-building-c').classList.contains('selected')), 'the map highlights Cabin C');
  ok(/from the shoreline/.test(await mp.textContent('#building-details')) && /Main view/.test(await mp.textContent('#building-details')), 'the details panel lists the view and computed siting checks');
  ok(Math.abs(await mp.evaluate(() => document.querySelector('#building-details').getBoundingClientRect().height) - detailsHeightBefore) < 2, 'selecting a building does not resize the details panel');
  const mapKeyLayout = await mp.evaluate(() => { const m = document.querySelector('.map').getBoundingClientRect(); const k = document.querySelector('#map-key').getBoundingClientRect(); return { mapBottom: m.bottom, keyLeft: k.left, mapLeft: m.left, keyTop: k.top }; });
  ok(mapKeyLayout.keyTop >= mapKeyLayout.mapBottom - 2 && Math.abs(mapKeyLayout.keyLeft - mapKeyLayout.mapLeft) < 3, 'the map key sits below the wider map and aligns with it');
  await mp.focus('.skip-local');
  await mp.waitForTimeout(120);
  const localSkip = await mp.evaluate(() => { const e = document.activeElement; return { cls: e.className, href: e.getAttribute('href') }; });
  ok(/skip-local/.test(localSkip.cls) && localSkip.href === '#map-key', 'the local skip link is focusable and targets the map key');
  await mp.focus('[data-choice="lodge"]');
  await mp.keyboard.press('Enter');
  ok(await mp.getAttribute('[data-choice="c"]', 'aria-pressed') === 'false' && await mp.getAttribute('[data-choice="lodge"]', 'aria-pressed') === 'true', 'Enter selects the lodge and releases Cabin C');
  await mp.focus('[data-layer="trees"]');
  await mp.keyboard.press('Space');
  ok(await mp.evaluate(() => getComputedStyle(document.querySelector('#map-layer-trees')).display === 'none'), 'map layer checkbox hides the tree canopy');
  await mp.keyboard.press('Space');
  await mp.focus('[data-layer="terrain"]');
  await mp.keyboard.press('Space');
  ok(await mp.evaluate(() => getComputedStyle(document.querySelector('#map-layer-terrain')).display === 'none'), 'map layer checkbox hides the terrain relief');
  await mp.keyboard.press('Space');
  ok(await mp.evaluate(() => getComputedStyle(document.querySelector('#map-layer-potential')).display === 'none'), 'the illustrative potential-building layer starts hidden');
  await mp.click('[data-choice="a"]');
  const homeHref = await mp.getAttribute('#building-details a', 'href');
  ok(/homes\/Cedar-1-simple\/$/.test(homeHref), 'the map details link points to the descriptive Cedar home page');
  ok(await mp.locator('#map-expand').count() === 1, 'the map offers a full-screen control');
  ok(/site-plan\.svg$/.test(await mp.getAttribute('.map-actions a', 'href')), 'the map offers the full-size SVG');
  await mp.goto(BASE + 'hamlet/?building=lodge');
  await mp.waitForTimeout(300);
  ok(await mp.getAttribute('[data-choice="lodge"]', 'aria-pressed') === 'true', 'a building deep link selects the lodge on the map');

  await axe(mp, 'hamlet map page');
  await shot(mp, 'hamlet-map', true);
  await map.context.close();

  section('Dedicated home pages');
  const homesIndex = await open('homes/');
  ok(homesIndex.errors.length === 0, `homes index: no console errors${homesIndex.errors.length ? ': ' + homesIndex.errors.join(' | ') : ''}`);
  const homesState = await homesIndex.page.evaluate(() => ({ cards: document.querySelectorAll('.home-index-card').length, links: [...document.querySelectorAll('.home-index-card h2 a')].map((a) => a.href) }));
  ok(homesState.cards === 7 && homesState.links.every((u) => /\/homes\/[A-Za-z0-9-]+\/$/.test(u)), 'homes index has seven shareable home links');
  await axe(homesIndex.page, 'homes index');
  await shot(homesIndex.page, 'homes-index');
  const pine = await open('homes/Pine-1-simple/');
  ok(pine.errors.length === 0, `Cabin C page: no console errors${pine.errors.length ? ': ' + pine.errors.join(' | ') : ''}`);
  const pineState = await pine.page.evaluate(() => ({ title: document.title, h1: document.querySelector('h1') && document.querySelector('h1').textContent, ids: [...document.querySelectorAll('h2[id]')].map((h) => h.id) }));
  ok(/Cabin C/.test(pineState.title) && /Pine/.test(pineState.h1), 'Cabin C page has its own title and heading');
  ok(['orientation','main-view','nearby','path','winter','siting','design-note','drawings'].every((id) => pineState.ids.indexOf(id) >= 0), 'Cabin C page has the shareable section anchors');
  ok(/hamlet\/\?building=c$/.test(await pine.page.getAttribute('.home-map-link a', 'href')), 'Cabin C has a direct map link to its building');
  const juniper = await open('homes/Juniper-1-compact/');
  ok(await juniper.page.evaluate(() => document.querySelector('#arrangement img, img[src*="homes/f/front.svg"]').naturalWidth > 0), 'Juniper shows a picture of its small tower');
  ok(/27 m²/.test(await juniper.page.textContent('#main')), 'Juniper reports the floor area of both floors');
  await juniper.context.close();


  await pine.page.goto(BASE + 'homes/Pine-1-simple/#main-view');
  await pine.page.waitForTimeout(1200);
  ok(await pine.page.evaluate(() => location.hash === '#main-view' && document.querySelector('#main-view').getBoundingClientRect().top < 200), 'Cabin C #main-view anchor opens at the section');
  await axe(pine.page, 'Cabin C page');
  await shot(pine.page, 'cabin-c-page', true);
  await pine.context.close();
  await homesIndex.context.close();

  section('Main-page home cards and Cabin A page');
  ok(await page.locator('#homes .home-index-card').count() === 7, 'the main page shows seven home cards');
  ok(await page.locator('.map-promo a[href="hamlet/"]').count() === 1, 'the main page has a map preview card linking to the map');

  ok(await page.locator('#homes img.home-card-image').first().evaluate((i) => i.getAttribute('loading') === 'lazy'), 'home card diagrams are lazy-loaded');
  const accessible = await open('homes/Cedar-Accessible/');
  ok(accessible.errors.length === 0, `Cedar Accessible: no console errors${accessible.errors.length ? ': ' + accessible.errors.join(' | ') : ''}`);
  ok(await accessible.page.evaluate(() => document.querySelector('.system-figure img').naturalWidth > 0), 'Cedar Accessible plan loads');
  ok(/single bed/i.test(await accessible.page.textContent('main')) && /double bed/i.test(await accessible.page.textContent('main')), 'Cedar Accessible states the single-vs-double tradeoff');
  await axe(accessible.page, 'Cedar Accessible');
  await accessible.context.close();
  const cabin = await open('cabin-a/');
  ok(cabin.errors.length === 0, `Cabin A page: no console errors${cabin.errors.length ? ': ' + cabin.errors.join(' | ') : ''}`);
  const cabinState = await cabin.page.evaluate(() => ({ plan: !!document.querySelector('#plan img'), drawings: document.querySelectorAll('.model-page-figure img').length, rooms: document.querySelectorAll('#rooms table tbody tr').length }));
  ok(cabinState.plan && cabinState.drawings === 4 && cabinState.rooms >= 4, 'Cabin A page has the plan, drawings and room schedule');
  ok(await cabin.page.evaluate(() => document.querySelector('#plan img').naturalWidth > 0), 'Cabin A page plan loads');
  await axe(cabin.page, 'Cabin A page');
  await shot(cabin.page, 'cabin-a-page', true);
  await cabin.context.close();

  const label = () => page.getAttribute('#explorer-canvas svg', 'aria-label');
  const picture = () => page.evaluate(() => { const i = document.querySelector('#explorer-canvas img'); return i ? { alt: i.alt, src: i.getAttribute('src'), loaded: i.naturalWidth > 0 } : null; });
  await page.locator('#inside').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const cedar = await picture();
  ok(cedar && cedar.loaded && /homes\/a\/inside-0\.svg/.test(cedar.src) && cedar.alt.length > 30, 'Look inside opens Cedar as a drawing with a text description');
  await page.focus('button[data-room="w-bath"]');
  await page.keyboard.press('Enter');
  ok(await page.getAttribute('button[data-room="w-bath"]', 'aria-pressed') === 'true', 'Enter highlights the bathroom');
  ok(/Bathroom: about \d/.test(await page.textContent('#room-status')), 'room selection is announced with approximate dimensions');
  ok(/#w-bath$/.test((await picture()).src) && /Bathroom highlighted/.test((await picture()).alt) && /Bathroom highlighted/.test(await page.textContent('#explorer-caption')), 'the drawing, its description and its caption follow the selection');
  ok((await picture()).alt !== (await page.textContent('#explorer-caption')).trim(), 'the caption does not repeat the text alternative word for word');
  await page.focus('input[name="ex-picture"]:checked');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(250);
  ok(!/inside-0/.test((await picture()).src) && (await picture()).loaded, 'arrow keys change the view of a cabin');
  await page.check('input[name="ex-building"][value="lodge"]');
  await page.waitForTimeout(250);
  ok(/Common lodge:/.test(await label()) && await page.$('button[data-room="hall"]') !== null, 'building switch loads the lodge and its rooms');
  await page.focus('input[name="ex-mode"]:checked');
  await page.keyboard.press('ArrowLeft');
  ok(/near walls cut away/.test(await label()), 'arrow keys change the cutaway mode');
  await page.focus('input[name="ex-view"]:checked');
  await page.keyboard.press('ArrowRight');
  ok(/south-east/.test(await label()), 'arrow keys turn the lodge model');
  ok(await page.evaluate(() => document.querySelector('input[name="ex-roof"][value="biosolar"]') === null), 'no biosolar roof option is offered');
  await shot(page, 'desktop-explorer-lodge');
  const exHomes = await page.evaluate(() => [...document.querySelectorAll('input[name="ex-building"]')].map((r) => r.value));
  ok(exHomes.length === 7 && ['a','b','c','d','e','f','lodge'].every((id) => exHomes.indexOf(id) >= 0), 'Look inside lists all seven buildings');
  for (const [id, room] of [['b', 'b-living'], ['c', 'c-view'], ['d', 'd-meadow'], ['e', 'e-bath'], ['f', 'f-studio']]) {
    await page.check(`input[name="ex-building"][value="${id}"]`);
    await page.click(`button[data-room="${room}"]`);
    await page.waitForTimeout(300);
    const shown = await picture();
    ok(shown && shown.loaded && shown.src.indexOf(`homes/${id}/inside-`) >= 0 && shown.src.endsWith('#' + room), `Cabin ${id.toUpperCase()} shows the floor that holds the chosen second-container room`);
  }

  await page.locator('#homes').screenshot({ path: SHOTS ? path.join(SHOTS, 'desktop-homes.png') : undefined }).catch(() => {});
  await axe(page, 'after interaction');
  ok(errors.length === 0, `no errors during interaction${errors.length ? ': ' + errors.join(' | ') : ''}`);
  ok(await page.evaluate(() => document.getAnimations().length === 0), 'no running animations');

  section('Requests and links');
  ok(foreign.length === 0, `no third-party requests${foreign.length ? ': ' + foreign.join(', ') : ''}`);
  const bad = log.filter((l) => l.status !== 200);
  ok(bad.length === 0, `every requested file exists${bad.length ? ': ' + bad.map((b) => b.url).join(', ') : ''}`);
  const hrefs = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')).filter((h) => !/^(https?:|#|mailto:)/.test(h)))]);
  const broken = [];
  for (const h of hrefs) { const r = await page.request.get(BASE + h); if (r.status() !== 200) broken.push(h); }
  ok(broken.length === 0, `all ${hrefs.length} local links return 200${broken.length ? ': ' + broken.join(', ') : ''}`);
  await context.close();

  /* ------------------------------------------------------------ */
  section('Small screens (320 px, equivalent to 400% zoom)');
  ({ context, page, errors } = await open({ viewport: { width: 320, height: 640 } }));
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320), 'no horizontal scrolling at 320 px');
  const small = await page.evaluate(() => [...document.querySelectorAll('button, fieldset.segmented label, .layers label, fieldset.checks label, .action, summary')]
    .filter((e) => e.offsetParent !== null).map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 30), w: r.width, h: r.height }; })
    .filter((r) => r.w < 24 || r.h < 24));
  ok(small.length === 0, `controls meet the 24 px target size${small.length ? ': ' + small.map((s) => s.t).join(', ') : ''}`);
  await axe(page, '320 px');
  await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }' });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320), 'WCAG text spacing overrides cause no horizontal scrolling at 320 px');
  await shot(page, 'mobile-full', true);
  await context.close();

  /* ------------------------------------------------------------ */
  section('Resident community pages');
  const community = await open('community/');
  ok(community.errors.length === 0, `community page: no console errors${community.errors.length ? ': ' + community.errors.join(' | ') : ''}`);
  const communityText = await community.page.textContent('main');
  ok(/What is it\?/.test(communityText) && /What would I have privately\?/.test(communityText) && /What is unresolved\?/.test(communityText), 'community page answers the resident questions');
  await axe(community.page, 'community page');
  await shot(community.page, 'community-page', true);
  await community.context.close();

  const story = await open('community/story/', { viewport: { width: 320, height: 640 } });
  ok(story.errors.length === 0 && await story.page.evaluate(() => document.documentElement.scrollWidth <= 320), 'story of change: no console errors and no horizontal scrolling at 320 px');
  await axe(story.page, 'story of change at 320 px');
  await story.context.close();

  const ownership = await open('community/ownership/');
  ok(/Who owns what/.test(await ownership.page.textContent('main')) && /No binding model/.test(await ownership.page.textContent('main')), 'ownership guide separates land, home, lease, membership and association');
  await axe(ownership.page, 'ownership guide');
  await ownership.context.close();

  const costs = await open('community/costs/');
  await costs.page.fill('[id="initial-0"]', '100000');
  await costs.page.fill('[id="operating-0"]', '12000');
  await costs.page.fill('#worksheet-households', '6');
  await costs.page.click('#calculate-costs');
  await costs.page.waitForTimeout(200);
  const costText = await costs.page.textContent('#cost-result');
  ok(/100,000/.test(costText) && /12,000/.test(costText) && /2,000/.test(costText), 'cost worksheet adds user-entered assumptions and divides shared operating costs');
  await axe(costs.page, 'cost worksheet');
  await costs.context.close();

  const living = await open('living/');
  ok(/Living here is a set of tradeoffs/.test(await living.page.textContent('main')) && /step-free is not enough/i.test(await living.page.textContent('main')), 'practical-living guide covers tradeoffs and accessibility limits');
  await axe(living.page, 'living guide');
  await living.context.close();

  const usability = await open('community/usability/');
  ok(/No representative residents have completed it yet/.test(await usability.page.textContent('main')) && /Results template/.test(await usability.page.textContent('main')), 'usability page is a plan, not a completed test claim');
  await axe(usability.page, 'usability plan');
  await usability.context.close();

  const participate = await open('participate/');
  ok(/No contact database/.test(await participate.page.textContent('main')) && /GitHub issue/.test(await participate.page.textContent('main')), 'participation path does not require a contact database');
  await axe(participate.page, 'participation page');
  await participate.context.close();

  const licensing = await open('licensing/');
  ok(/No automatic relicensing/.test(await licensing.page.textContent('main')) && /AGPL-3\.0-or-later/.test(await licensing.page.textContent('main')), 'licensing page records current and intended licences');
  await axe(licensing.page, 'licensing page');
  await licensing.context.close();

  const smallCommunity = await open('community/', { viewport: { width: 320, height: 640 } });
  ok(await smallCommunity.page.evaluate(() => document.documentElement.scrollWidth <= 320), 'community page has no horizontal scrolling at 320 px');
  await axe(smallCommunity.page, 'community page at 320 px');
  await smallCommunity.context.close();

  /* ------------------------------------------------------------ */
  section('Motion preferences');
  ({ context, page } = await open({ reducedMotion: 'reduce' }));
  ok(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior) === 'auto', 'reduced motion: no smooth scrolling');
  const moving = await page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => { const s = getComputedStyle(e); return parseFloat(s.transitionDuration) > 0 || (s.animationName !== 'none' && parseFloat(s.animationDuration) > 0); }).length);
  ok(moving === 0, 'reduced motion: no transitions or animations anywhere');
  await context.close();
  ({ context, page } = await open({ reducedMotion: 'no-preference' }));
  ok(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior) === 'smooth', 'smooth scrolling only when motion is welcome');
  await context.close();

  /* ------------------------------------------------------------ */
  section('Dark scheme and forced colours');
  ({ context, page } = await open('hamlet/', { colorScheme: 'dark' }));
  await page.click('[data-choice="b"]');
  await axe(page, 'dark scheme');
  await shot(page, 'dark-top');
  await context.close();
  /* Every page, so that a light panel cannot end up behind light text unnoticed. */
  const siteRoot = path.join(ROOT, 'site');
  const pages = fs.readdirSync(siteRoot, { recursive: true }).map((f) => f.split(path.sep).join('/')).filter((f) => f.endsWith('.html') && !/http-equiv="refresh"/i.test(fs.readFileSync(path.join(siteRoot, f), 'utf8')));
  const darkContext = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark' });
  const queue = [...pages], lowContrast = [];
  await Promise.all([1, 2, 3].map(async () => {
    const tab = await darkContext.newPage();
    while (queue.length) {
      const f = queue.pop();
      await tab.goto(BASE + f, { waitUntil: 'load' });
      await tab.addScriptTag({ content: AXE });
      const n = await tab.evaluate(async () => {
        document.querySelectorAll('details').forEach((d) => { d.open = true; });
        const r = await window.axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] }, resultTypes: ['violations'] });
        return r.violations.reduce((sum, v) => sum + v.nodes.length, 0);
      });
      if (n) lowContrast.push(`${f} (${n})`);
    }
  }));
  await darkContext.close();
  ok(pages.length > 50 && lowContrast.length === 0, `dark scheme: axe-core finds no low-contrast text on any of ${pages.length} pages${lowContrast.length ? ' -> ' + lowContrast.join(', ') : ''}`);
  ({ context, page, errors } = await open('hamlet/', { forcedColors: 'active' }));
  await page.click('[data-choice="b"]');
  ok(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('[data-choice="b"]')).borderTopWidth) >= 3), 'forced colours: pressed buttons keep a visible border');
  ok(errors.length === 0, 'forced colours: no errors');
  await shot(page, 'forced-colours');
  await context.close();

  /* ------------------------------------------------------------ */
  section('Without JavaScript (site scripts blocked)');
  context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.route(/\/(script|js\/[a-z-]+)\.js$/, (r) => r.abort());
  page = await context.newPage();
  await page.goto(BASE, { waitUntil: 'load' });
  ok(await page.evaluate(() => !document.documentElement.classList.contains('js') && !window.EcoModel), 'page loaded with its scripts blocked');
  ok(await visible(page, '#explorer-canvas img'), 'static cutaway image stands in for the explorer');
  ok(await page.evaluate(() => [...document.querySelectorAll('[data-enhance]')].every((e) => e.offsetParent === null)), 'script-only controls stay hidden');
  await page.goto(BASE + 'cabin-a/');
  for (const id of ['plan', 'elevations', 'section', 'axonometric']) {
    ok(await visible(page, `#${id} img`), `Cabin A #${id} drawing is shown without JavaScript`);
  }
  ok(await page.evaluate(() => document.querySelectorAll('#rooms table').length === 1), 'Cabin A room schedule is present without JavaScript');
  await page.goto(BASE + 'lodge/');
  for (const id of ['plan', 'elevations', 'section', 'axonometric']) {
    ok(await visible(page, `#${id} img`), `Lodge #${id} drawing is shown without JavaScript`);
  }
  ok(await page.evaluate(() => document.querySelectorAll('#rooms table').length === 1), 'Lodge room schedule is present without JavaScript');
  await axe(page, 'no JavaScript model page');
  await page.goto(BASE);
  ok(await page.evaluate(() => [...document.querySelectorAll('#homes .home-index-card')].filter((e) => e.offsetParent !== null).length === 7), 'all seven home cards are visible without JavaScript');
  ok(await page.evaluate(() => document.querySelectorAll('#homes img.home-card-image').length === 7), 'all seven home-card view diagrams are present without JavaScript');
  await axe(page, 'no JavaScript');
  await context.close();
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
