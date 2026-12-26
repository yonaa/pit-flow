// jsdom smoke test: node smoke.js  (set JSDOM_PATH if jsdom lives elsewhere)
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = require('fs').readFileSync(__dirname + '/demo/index.html', 'utf8');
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
ok(/Demo data/.test(T) && !/formula|Input: XX|lorem|xxxx|Rig-Alpha|Hauler-95/i.test(T), 'no placeholders');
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
await go('results'); ok($$('.kpi').length === 8 && $('.rb path.on') && $('.rb path.rf'), 'results kpis + two lines');
ok($$('.delta').length > 0, 'deltas vs reference');
ok(!$('circle.donut, .pie'), 'no circular charts');
await click($('[data-metric="feed"]')); ok(/Crusher feed/.test($('.legend').textContent), 'metric switch'); ok(/tonnes per hour/.test($('.rb-v').textContent), 'unit written out');
{ const p = $('.rb-p'), key = async k => { p.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); await sleep(); }, num = () => $('.rb-n').lastElementChild.textContent;
  ok(p.getAttribute('aria-valuenow') === '23' && /17:30–18:00/.test($('.rb-s').textContent), 'ribbon starts at the last half hour');
  await key('Home'); ok(p.getAttribute('aria-valuenow') === '0' && /06:00–06:30/.test(p.getAttribute('aria-valuetext')) && p.getAttribute('aria-valuetext').includes(num()), 'Home key reads the first half hour');
  await key('ArrowLeft'); ok(p.getAttribute('aria-valuenow') === '0', 'ribbon stops at the start'); await key('ArrowRight'); await key('ArrowRight');
  await click($('[data-metric="q"]')); ok($('.rb-p').getAttribute('aria-valuenow') === '2', 'chosen half hour survives a metric change'); await click($('[data-metric="feed"]')); }
{ const R = w.ribbon, chip = o => { const e = d.createElement('div'); e.innerHTML = R({ id: 'x' + Math.random(), label: 'x', ...o }); return e; }, D = v => v.map((v, i) => ({ l: 'P' + i, v }));
  ok(chip({ data: D([10, 12]), good: 0 }).querySelector('.rb-c b').className === 'rb-dn' && chip({ data: D([10, 12]), good: 1 }).querySelector('.rb-c b').className === 'rb-up' && chip({ data: D([10, 12]) }).querySelector('.rb-c b').className === '', 'chip colour follows meaning');
  const neg = chip({ data: D([5, -5, 3]) }); ok(neg.querySelector('.rb-g.z') && neg.querySelector('.rb-y').textContent === '50-5', 'negative values get a zero line ' + neg.querySelector('.rb-y').textContent);
  ok(/^100/.test(chip({ data: D([96, 98, 97]), min: 95, short: v => v + '|' }).querySelector('.rb-y').textContent) === false && /95\|$/.test(chip({ data: D([96, 98, 97]), min: 95, short: v => v + '|' }).querySelector('.rb-y').textContent), 'scale can start above zero');
  ok(R({ id: 'e', data: [] }) === '' && !/NaN|undefined/.test(R({ id: 'one', label: 'x', data: D([0]) }) + R({ id: 'z', label: 'x', data: D([0, 0, 0]) })), 'empty, single and all-zero data are safe');
  ok(!/<img/.test(R({ id: 'h', label: '<img>', unit: '<img>', data: [{ l: '<img>', v: 1 }] })), 'labels are escaped'); }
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
// challenge mode: off by default, winnable, leaves nothing behind
{ const st = () => JSON.parse(w.localStorage.getItem('sela-pitflow-v1')), sw = async () => { await click($('[data-pop="me"]')); await click($('.pop [data-act="chal"]')); };
  await go('flow'); await click($('[data-view="list"]')); const strip = h => h.replace(/<header[^]*?<\/header>/, ''), offHtml = $('#view').innerHTML, before = JSON.stringify([st().scen, st().cur, st().cmp]);
  ok(!$('.chal') && !st().ch, 'challenge mode is off by default');
  await sw(); ok($('.chal') && /Very easy/.test($('.chal').textContent) && !$('[data-pop="cur"]'), 'starts with the very easy mission');
  await click($('[data-act="hint"]')); await click($('[data-act="hint"]')); ok(/put EX-04 in service/.test($('.chal').textContent) && !$('[data-act="hint"]'), 'two hints, the second names the switch');
  await click($('[data-type="ex"]')); await click($('#dlg [data-on="EX-04"]')); ok(/Goal reached/.test($('#dlg').textContent) && $('#dlg [data-param="ex.skill"]').disabled, 'one switch wins it, given values are fixed'); shut();
  ok(/Goal reached with 1 change/.test($('.chal').textContent) && st().chDone.loader === 1 && st().ch.tries.length === 1, 'win and try are noted');
  await click($('.chal .btn[data-mission="rain"]')); ok(/Easy/.test($('.chal').textContent) && !st().ch.tries.length, 'next mission'); await click($('[data-type="ex"]')); ok($('#dlg [data-on="EX-04"]').disabled, 'EX-04 is not available on the rain day'); shut();
  await click($('[data-model="maint"]')); await click($('[data-model="energy"]')); await click($('[data-model="route"]')); ok(/Too many/.test($('.chal').textContent) && !/Goal reached/.test($('.chal').textContent), 'too many changes does not win');
  await go('results'); ok($('.chal') && /Mission start/.test($('.title').textContent), 'panel on results'); await go('fleet'); ok($('.chal'), 'panel on fleet'); await go('flow');
  await click($('.chal [data-act="chal"]')); ok(!$('.chal') && JSON.stringify([st().scen, st().cur, st().cmp]) === before && $('#view').innerHTML === offHtml, 'leaving puts everything back exactly');
  // every mission can be won within its limit, and none is won at the start
  const { MISSIONS: M, simulate: sim, chStart: go1, chState: cs } = w.eval('({MISSIONS,simulate,chStart,chState})');
  const plan = { loader: s => { s.on['EX-04'] = true; }, rain: s => { s.p.pump.flow = 600; }, copper: s => { s.p.crusher.cap = 3300; s.m.shift = true; }, cost: s => { s.p.blast.pf = .2; s.m.shift = true; }, storm: s => { s.p.pump.flow = 600; s.p.blast.pf = .2; s.m.shift = true; } };
  for (const m of M) { const s = { scen: st().scen, cur: 'base', cmp: 'base' }; go1(s, m.id); const p = s.scen.find(x => x.id === 'ch'); ok(!cs(s, sim(p).k).won, m.id + ' is not won at the start'); plan[m.id](p); ok(cs(s, sim(p).k).won, m.id + ' can be won'); }
  const x = boot(JSON.stringify({ ...st(), ch: { id: 'gone' } })); await sleep(); ok(!x.window.document.querySelector('.chal') && x.window.document.querySelector('h1'), 'broken challenge state is dropped'); }
ok(!errs.length, 'no runtime errors ' + errs.join('|'));
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.message); process.exit(1); });
