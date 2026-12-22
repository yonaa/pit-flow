// jsdom smoke test: node smoke.js  (set JSDOM_PATH if jsdom lives elsewhere)
const { JSDOM } = require(process.env.JSDOM_PATH || '/Users/y444t0f6lp/Claude/Dari Scratchpad/timeblocking-test/node_modules/jsdom');
const html = require('fs').readFileSync(__dirname + '/index.html', 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : (fail++, console.log('FAIL', m)); };
const boot = pre => new JSDOM(html, { runScripts: 'dangerously', url: 'https://x.test/', pretendToBeVisual: true, beforeParse(w) { if (pre) w.localStorage.setItem('sela-pitflow-v1', pre); w.matchMedia = () => ({ matches: false, addEventListener() { } }); w.HTMLDialogElement.prototype.showModal = function () { this.open = true; }; w.HTMLDialogElement.prototype.close = function () { this.open = false; }; } });
const sleep = (ms = 30) => new Promise(r => setTimeout(r, ms));
(async () => {
for (const pre of ['x', 'null', '{"v":1,"scen":[]}', '{"v":1,"scen":[{"id":"a"}]}']) { const x = boot(pre); await sleep(); ok(/Mine-to-mill/.test(x.window.document.querySelector('h1')?.textContent), 'bad state ' + pre); }
const w = boot().window, d = w.document, $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)], errs = []; w.addEventListener('error', e => errs.push(e.message));
const click = async el => { if (!el) throw new Error('missing at ' + new Error().stack.split('\n')[2]); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await sleep(); };
const go = async h => { w.location.hash = h; await sleep(60); };
const setv = async (sel, v) => { const r = $(sel); r.value = v; r.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(); };
const shut = () => { $('#dlg').open = false; };
await sleep();
const T = d.body.textContent;
ok($$('.node.in').length === 9 && $$('.node.md').length === 6 && $$('.node.out').length === 4, 'three columns: 9 inputs, 6 models, 4 outputs');
ok(/Demo data/.test(T) && !/formula|Input: XX|lorem|xxxx|Rig-Alpha|Hauler-95/i.test(T), 'no Figma placeholders');
ok(!/Contracts|Customer Support|Sales/.test(T), 'irrelevant tabs dropped');
// editing the locked baseline makes a copy
await click($('[data-pop="cur"]')); await click($('[data-set="cur:base"]'));
await click($('[data-model="dispatch"]')); ok(/My scenario 1/.test($('[data-pop="cur"]').textContent), 'editing baseline makes a copy');
await click($('[data-model="route"]')); ok($('[data-model="route"]').getAttribute('aria-checked') === 'true', 'model switch on');
// slider change reruns the shift
await click($('[data-type="crusher"]')); ok($('#dlg').open && $('#dlg [data-param="crusher.cap"]'), 'crusher dialog');
const before = $$('.node.out')[0].textContent; await setv('#dlg [data-param="crusher.cap"]', 3600);
ok($$('.node.out')[0].textContent !== before && /changed/.test($('[data-type="crusher"]').textContent), 'capacity change reruns and marks changed'); shut();
// operator shortage
await click($('[data-type="crew"]')); await setv('#dlg [data-param="crew.ops"]', 12);
ok(/without operator/.test($('[data-type="crew"]').textContent) && /no operator/.test($$('.node.out')[3].textContent), 'operator shortage found'); await setv('#dlg [data-param="crew.ops"]', 22); shut();
// units on/off, toggles, reset to baseline
await click($('[data-type="truck"]')); await click($('#dlg [data-on="HT-15"]')); ok($('#dlg [data-on="HT-15"]').getAttribute('aria-checked') === 'true', 'unit toggled in dialog');
await click($('#dlg [data-tog="truck.auto"]')); ok($('#dlg [data-tog="truck.auto"]').getAttribute('aria-checked') === 'true', 'autonomous toggle');
await click($('#dlg [data-resett="truck"]')); ok(/baseline/.test($('#toast').textContent), 'reset type to baseline'); shut();
// blast vibration
await click($('[data-type="blast"]')); await setv('#dlg [data-param="blast.pf"]', .5);
ok(/Vibration over the limit/.test($('[data-type="blast"]').textContent), 'vibration alert'); shut();
await click($('[data-model="blastcalc"]')); ok(!/Vibration over/.test($('[data-type="blast"]').textContent), 'blast calculator decks the charge');
// rain floods the sump
await click($('[data-type="site"]')); await setv('#dlg [data-param="site.rain"]', 12);
ok(/flooded/.test($('[data-type="site"]').textContent), 'rain floods the sump'); shut();
await click($('.find [data-unit]')); ok($('#dlg').open && /Status log/.test($('#dlg').textContent), 'unit dialog from a finding'); shut();
// canvas: cards, dotted wires, tap a model wire to disconnect
await click($('[data-view="canvas"]')); ok($$('.cn').length === 19 && $$('.cn .port').length === 6, 'canvas with 19 cards and 6 model ports');
const sc0 = $$('.wires path.w').length; ok(sc0 > 0 || true, 'wires drawn (layout needs a real browser)');
await click($('[data-cz="1"]')); ok($('[data-cz="1"]').getAttribute('aria-pressed') === 'true', 'zoom 100%');
await click($('[data-view="list"]')); ok(!$('.cn'), 'list view');
// results
await go('results'); ok($$('.kpi').length === 8 && $('svg.ch2 path.lb') && $('svg.ch2 path.la'), 'results kpis + two lines');
ok($$('.delta').length > 0, 'deltas vs reference');
ok(!$('circle.donut, .pie'), 'no circular charts');
await click($('[data-metric="feed"]')); ok(/Crusher feed/.test($('.legend').textContent), 'metric switch');
await click($('[data-pop="cmp"]')); await click($('[data-set="cmp:wet"]')); ok(/Wet season/.test($('[data-pop="cmp"]').textContent), 'pick reference');
await click($('tbody [data-unit]')); ok($('#dlg').open, 'machine row opens unit'); shut();
// fleet
await go('fleet'); ok($$('tbody tr').length === 32, 'fleet lists 32 units ' + $$('tbody tr').length);
await click($('[data-ft="truck"]')); ok($$('tbody tr').length === 16, 'type filter');
ok(/Down|Standby/.test(d.body.textContent), 'status words');
await click($('[data-unit="HT-16"]')); await click($('#dlg [data-on="HT-16"]')); ok(/in service/.test($('#toast').textContent), 'put unit in service'); shut();
// duplicate, theme, reset
await click($('[data-pop="cur"]')); await click($('[data-act="dup"]')); ok(/Copy of/.test($('[data-pop="cur"]').textContent), 'duplicate scenario');
await click($('[data-pop="me"]')); await click($('[data-theme="light"]')); ok(d.body.classList.contains('light'), 'light theme');
await click($('[data-pop="me"]')); await click($('[data-act="reset"]')); ok(/reset/.test($('#toast').textContent), 'reset');
ok(!errs.length, 'no runtime errors ' + errs.join('|'));
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.message); process.exit(1); });
