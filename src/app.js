{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CHEV = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const nf = (v, d = 0) => (+v).toLocaleString('en', { minimumFractionDigits: d, maximumFractionDigits: d });
const idr = v => v >= 1e9 ? 'IDR ' + nf(v / 1e9, 2) + ' bn' : v >= 1e6 ? 'IDR ' + nf(v / 1e6, 0) + ' m' : 'IDR ' + nf(v);
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- state ---------- */
const KEY = 'sela-pitflow-v1';
const fresh = () => ({ v: 1, theme: '', scen: clone(SEED_SCEN), cur: 'smart', cmp: 'base', metric: 'moved', ft: 'all', fq: '', view: '', cz: '.75', pos: {} });
let S; try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
const okScen = x => x && x.id && x.n && x.p && x.m && x.on && Object.keys(TYPES).every(t => x.p[t]);
if (!(S && S.v === 1 && Array.isArray(S.scen) && S.scen.length && S.scen.every(okScen))) S = fresh();
if (S.ch && !(chM(S) && S.ch.back && Array.isArray(S.ch.tries) && ['ch0', 'ch'].every(id => S.scen.some(x => x.id === id)))) { S.ch.back = S.ch.back || {}; chLeave(S); }
if (!S.scen.some(x => x.id === S.cur)) S.cur = S.scen[0].id; if (!S.scen.some(x => x.id === S.cmp)) S.cmp = S.scen[0].id;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
let pop = null, undoSnap = null;
const SC = id => S.scen.find(x => x.id === id), cur = () => SC(S.cur), base = () => (S.ch && SC('ch0')) || S.scen.find(x => x.lock) || S.scen[0], BN = () => S.ch ? 'start' : 'baseline';
const memo = new Map();
const result = sc => { const k = JSON.stringify([sc.p, sc.m, sc.on]); if (!memo.has(k)) { if (memo.size > 40) memo.clear(); memo.set(k, simulate(sc)); } return memo.get(k); };

/* ---------- vocabulary ---------- */
const badge = (t, c, ic) => `<span class="badge st-${c}"><b class="bi" aria-hidden="true">${ic}</b>${esc(t)}</span>`;
const unitSt = (u, sc = cur(), r = result(sc)) => !sc.on[u.id] ? (S.ch && chM(S).free?.includes(u.id) ? ['Ready', 'orange', '!', 'Repaired, still parked'] : /^down|in workshop/i.test(u.why) ? ['Down', 'red', '✕', u.why] : ['Standby', 'grey', '‖', u.why || 'Switched off in this scenario']) : r.parked.includes(u.id) ? ['No operator', 'orange', '!', 'Parked: not enough operators'] : ['Working', 'green', '●', ''];
const tile = (t, s = 34) => `<span class="tile h-${TYPES[t].hue}" style="--s:${s}px" aria-hidden="true">${TYPES[t].code}</span>`;
const unitLk = id => U(id) ? `<button class="lk" data-unit="${id}">${esc(id)}</button>` : '';
const KIND = { bad: ['red', '✕'], warn: ['orange', '!'], ok: ['green', '✓'], info: ['grey', '·'] };

/* ---------- helpers ---------- */
let tT;
const toast = (msg, undo) => { const el = $('#toast'); el.hidden = false; el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button class="link" id="undo">Undo</button>' : ''}`; if (undo) $('#undo').onclick = () => { if (undoSnap) S = JSON.parse(undoSnap); undoSnap = null; save(); el.hidden = true; if ($('#dlg').open) $('#dlg').close(); safe(); }; clearTimeout(tT); tT = setTimeout(() => el.hidden = true, 6000); };
const snap = () => { undoSnap = JSON.stringify(S); };
const dlg = html => { const d = $('#dlg'); d.innerHTML = html; if (!d.open) d.showModal(); };
const closeX = '<button type="button" class="ghost" data-x aria-label="Close">✕</button>';
const applyTheme = () => { const th = S.theme || document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'); document.body.classList.toggle('light', th === 'light'); };
const demo = `<p class="demo">Demo data. ${esc(ORG.n)}, ${esc(ORG.site)}, its people, machines and every number are fictional. The simulation is a simplified model, not a mine plan.</p>`;
const route = () => location.hash.slice(1) || 'flow';
const changed = (t, sc = cur()) => { const b = base(); return sc.id !== b.id && (JSON.stringify(sc.p[t]) !== JSON.stringify(b.p[t]) || UNITS.some(u => u.t === t && sc.on[u.id] !== b.on[u.id])); };
/* Editing the locked baseline makes a copy first, so the baseline stays a fair reference. */
const editable = () => { const sc = cur(); if (!sc.lock) return sc; const n = S.scen.filter(x => /^My scenario/.test(x.n)).length + 1, c = { ...clone(sc), id: 's' + Date.now().toString(36), n: 'My scenario ' + n, d: 'Copy of ' + sc.n + '.', lock: false }; S.scen.push(c); S.cur = c.id; toast(`The baseline stays as it is. Your change went into "${c.n}".`, true); return c; };
const spark = (vals, w = 220, h = 44, lab = true) => { const mx = Math.max(...vals, 1), pts = vals.map((v, i) => `${(i / (vals.length - 1)) * w},${h - (v / mx) * (h - 4) - 2}`).join(' '); return `<svg class="spark" viewBox="0 0 ${w} ${h + (lab ? 14 : 0)}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}"/>${lab ? `<text x="0" y="${h + 12}">06:00</text><text x="${w / 2}" y="${h + 12}" text-anchor="middle">12:00</text><text x="${w}" y="${h + 12}" text-anchor="end">18:00</text>` : ''}</svg>`; };

/* ---------- shell ---------- */
const NAV = [['flow', 'Flow'], ['results', 'Results'], ['fleet', 'Fleet']];
const shell = () => { applyDens();
  const r = route();
  $('#top').innerHTML = `<a class="logo" href="#flow" style="text-decoration:none"><b></b>PitFlow <small class="dsk">${esc(ORG.site)}</small></a>
  <nav class="mainnav" aria-label="Main">${NAV.map(([h, l]) => `<a href="#${h}" class="${r === h ? 'on' : ''}" ${r === h ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav><span class="sp"></span>
  <span class="s muted dsk">Shift <b class="num strong">${TODAY.split('-').reverse().join('.')} · 06:00–18:00</b></span>
  <div class="ddw"><button class="ghost" data-pop="me" aria-haspopup="true" aria-expanded="${pop === 'me'}" aria-label="Settings">⋯</button>${pop === 'me' ? `<div class="pop" role="menu">
    ${densMenu()}<div class="over" style="padding:8px 12px">Theme</div>${[['', 'System'], ['dark', 'Dark'], ['light', 'Light']].map(([k, l]) => `<button role="menuitemradio" aria-checked="${S.theme === k}" data-theme="${k}">${l}</button>`).join('')}
    <div class="over" style="padding:6px 12px">Extra</div><button role="menuitemcheckbox" aria-checked="${!!S.ch}" data-act="chal">Challenge mode<small>Optional. Five short missions, starting very easy</small></button>
    <div class="over" style="padding:6px 12px">Demo</div><button role="menuitem" data-act="reset">Reset demo data<small>Undo stays available for 6 seconds</small></button></div>` : ''}</div>`;
};
const scenPick = (key, label) => { const sc = SC(S[key]); if (S.ch) return `<span class="dd scn chs"><span class="over">${label}</span><b>${esc(sc.n)}</b></span>`; return `<div class="ddw"><button class="dd scn" data-pop="${key}" aria-haspopup="true" aria-expanded="${pop === key}"><span class="over">${label}</span><b>${esc(sc.n)}</b>${sc.lock ? '<span class="s muted">locked</span>' : ''} ${CHEV}</button>${pop === key ? `<div class="pop" role="menu">${S.scen.map(x => `<button role="menuitemradio" aria-checked="${S[key] === x.id}" data-set="${key}:${x.id}">${esc(x.n)}<small>${esc(x.d || '')}</small></button>`).join('')}${key === 'cur' ? '<button role="menuitem" data-act="dup">+ New scenario from this one</button>' : ''}</div>` : ''}</div>`; };

/* ---------- page: flow ---------- */
const inputLine = (t, sc, r) => {
  const p = sc.p[t], k = r.k, us = UNITS.filter(u => u.t === t), n = us.filter(u => sc.on[u.id]).length;
  const units = us.length > 1 ? `<span class="s muted">${n} of ${us.length} in service</span><br>` : '';
  const line = {
    site: `${p.rain ? p.rain + ' mm/h rain' : 'Dry'} · road ${p.road}/10 · rock ${p.hard} · limit ${p.ppv} mm/s`,
    drill: `${p.rpm} RPM · ${p.feed} kN · ${p.depth} m · ${p.bit}`, blast: `${p.pf} kg/t · ${p.burden} × ${p.burden} m pattern`, ex: `${p.bucket} m³ bucket · ${p.cycle} s cycle`,
    truck: `${p.payload} t · ${p.vmax} km/h${p.auto ? ' · autonomous' : ''}`, crew: `${p.ops} operators`, pump: `${p.flow} m³/h each`, crusher: `${nf(p.cap)} t/h`, plant: `${p.belt} m/s belt · ${p.rec}% recovery`,
  }[t];
  const res = {
    site: r.L.some(l => /flooded/.test(l.t)) ? 'Sump flooded during the shift' : 'No weather stops', drill: `${nf(k.metres)} m drilled by ${k.drills} rigs`, blast: k.alerts ? 'Vibration over the limit' : (r.L.find(l => /^Blast/.test(l.t))?.t.match(/[\d.]+ mm\/s/)?.[0] || 'No blast') + ' at the village',
    ex: `${k.ex} loading · ${nf(Object.entries(r.per).filter(([id]) => /^EX/.test(id)).reduce((a, [, v]) => a + v.util, 0) / Math.max(1, k.ex) * 100)}% busy`, truck: `${k.trucks} hauling · ${nf(k.tu * 100)}% busy · ${nf(k.qpt, 1)} min wait per trip`,
    crew: r.parked.length ? `${r.parked.length} machines without operator` : 'Every machine staffed', pump: `${nf(UNITS.filter(u => u.t === 'pump' && sc.on[u.id]).length * p.flow)} m³/h vs ${nf(sc.p.site.rain * 120)} m³/h inflow`,
    crusher: `${nf(k.feedAvg)} t/h average feed`, plant: `${nf(k.cu, 1)} t copper recovered`,
  }[t];
  const mv = r.S.map((x, i) => x.moved - (i ? r.S[i - 1].moved : 0)), sp = { ex: [mv, 'Tonnes loaded per half hour'], truck: [r.S.map(x => x.q), 'Minutes waiting per truck, per half hour'], crusher: [r.S.map(x => x.feed), 'Feed, t/h per half hour'] };
  return `<button class="node in ${changed(t, sc) ? 'chg' : ''}" data-type="${t}">${tile(t)}<span class="grow"><b>${esc(TYPES[t].n)}</b>${changed(t, sc) ? '<span class="chgd">changed</span>' : ''}<br>${units}<span class="s">${esc(line)}</span><br><span class="s muted">${esc(res)}</span>${sp[t] ? spark(sp[t][0], 220, 34) + `<span class="s muted">${sp[t][1]}</span>` : ''}</span></button>`;
};
/* Canvas layout: chain of machines left to right, models above what they act on, support inputs below. */
const LAY = { 'm-maint': [40, 20], 'm-blastcalc': [340, 20], 'm-route': [700, 20], 'm-dispatch': [980, 20], 'm-energy': [1260, 20],
  't-drill': [40, 290], 't-blast': [340, 290], 't-ex': [640, 290], 't-truck': [940, 290], 't-crusher': [1240, 290], 't-plant': [1540, 290],
  't-site': [40, 580], 't-pump': [340, 580], 't-crew': [790, 580], 'm-shift': [1090, 600],
  'o-cr': [1880, 20], 'o-mv': [1880, 300], 'o-cost': [1880, 520], 'o-find': [1540, 560] };
const EDGES = [['t-drill', 't-blast'], ['t-blast', 't-ex'], ['t-ex', 't-truck'], ['t-truck', 't-crusher'], ['t-crusher', 't-plant'], ['t-plant', 'o-cr'], ['t-truck', 'o-mv'],
  ['m-maint', 't-drill', 'maint'], ['m-blastcalc', 't-blast', 'blastcalc'], ['m-route', 't-truck', 'route'], ['m-dispatch', 't-crusher', 'dispatch'], ['m-energy', 't-crusher', 'energy'], ['m-shift', 't-crew', 'shift'],
  ['t-site', 't-drill', 0, 1], ['t-pump', 't-ex', 0, 1], ['t-crew', 't-ex', 0, 1], ['t-crew', 't-truck', 0, 1]];
const PW = 2160, PH = 860;
/* Which machines each model can be wired to. A model is on exactly when it is wired. */
const TG = { maint: ['t-drill', 't-ex', 't-truck'], blastcalc: ['t-blast'], route: ['t-truck'], dispatch: ['t-crusher', 't-truck'], energy: ['t-crusher'], shift: ['t-crew'] };
const flow = () => {
  const sc = cur(), r = result(sc), k = r.k, b = result(base());
  const d = (a, bb, good) => { if (sc.id === base().id || !bb) return ''; const pc = (a - bb) / bb * 100; if (Math.abs(pc) < .5) return '<span class="dl0 s muted">same as ' + BN() + '</span>'; const ok = good ? pc > 0 : pc < 0; return `<span class="delta ${ok ? 'up' : 'dn'}">${pc > 0 ? '▲' : '▼'} ${nf(Math.abs(pc), 1)}%</span>`; };
  const N = {};
  Object.keys(TYPES).forEach(t => N['t-' + t] = inputLine(t, sc, r));
  Object.entries(MODELS).forEach(([key, m]) => N['m-' + key] = `<div class="node md ${sc.m[key] ? 'onm' : ''}"><div class="row" style="justify-content:space-between;gap:10px"><b>${esc(m.n)}</b><button class="sw" role="switch" aria-checked="${sc.m[key]}" aria-label="${esc(m.n)}" data-model="${key}"><i></i></button></div><span class="s muted">${esc(m.d)}</span><code class="fx">${esc(m.f(sc.m[key]))}</code></div>`);
  N['o-cr'] = `<div class="node out"><span class="over">Crusher and plant</span><div class="big"><span class="num">${nf(k.crushed)}</span> t ore crushed ${d(k.crushed, b.k.crushed, 1)}</div><span class="s"><b class="num">${nf(k.cu, 1)} t</b> copper in concentrate ${d(k.cu, b.k.cu, 1)}</span>${spark(r.S.map(x => x.feed))}<span class="s muted">Crusher feed, t/h per half hour</span></div>`;
  N['o-mv'] = `<div class="node out"><span class="over">Material moved</span><div class="big"><span class="num">${nf(k.moved)}</span> t ${d(k.moved, b.k.moved, 1)}</div><div class="split">${[['Ore to crusher', k.crushed, 'var(--accent-g)'], ['ROM stockpile', k.rom, 'var(--h-orange)'], ['Waste dump', k.waste, 'var(--h-grey)']].map(([l, v, c]) => `<i style="flex:${v || 0};background:${c}" title="${l}: ${nf(v)} t"></i>`).join('')}</div><span class="s muted">${[['Ore to crusher', k.crushed], ['ROM stockpile', k.rom], ['Waste dump', k.waste]].map(([l, v]) => `${l} <b class="num strong">${nf(v)}</b>`).join(' · ')}</span></div>`;
  N['o-cost'] = `<div class="node out"><span class="over">Shift cost</span><div class="big"><span class="num">${nf(k.cpt)}</span> IDR per tonne ${d(k.cpt, b.k.cpt, 0)}</div><span class="s muted">${idr(k.total)} in all · ${nf(k.fpt, 2)} L diesel per tonne</span></div>`;
  N['o-find'] = `<div class="node out"><span class="over">What held the shift back</span><ul class="find">${r.F.map(f => `<li>${badge(f.k === 'ok' ? 'OK' : f.k === 'bad' ? 'Problem' : 'Watch', ...KIND[f.k])}<span>${esc(f.t)} ${f.id ? unitLk(f.id) : ''}</span></li>`).join('')}</ul></div>`;
  const canvas = (S.view || (innerWidth < 760 ? 'list' : 'canvas')) === 'canvas';
  const head = `<div class="title"><div><h1>Mine-to-mill flow</h1><p class="muted">One day shift at ${esc(ORG.site)}. Change any input or switch a model on, and the shift is simulated again straight away.</p></div><div class="row wrap">${scenPick('cur', 'Scenario')}<div class="sg" role="group" aria-label="Layout"><button aria-pressed="${canvas}" data-view="canvas">Canvas</button><button aria-pressed="${!canvas}" data-view="list">List</button></div><a class="btn" href="#results">Compare results</a></div></div>
  ${sc.lock ? '<div class="note a"><span>This is the locked baseline. Changing anything makes a new scenario, so you can compare against it.</span></div>' : ''}`;
  if (!canvas) return chPanel() + head + `<div class="flow">
    <section class="col1"><h2 class="ch"><span class="num">1</span> Inputs</h2>${Object.keys(TYPES).map(t => N['t-' + t]).join('')}</section>
    <section class="col1"><h2 class="ch"><span class="num">2</span> Process models</h2>${Object.keys(MODELS).map(m => N['m-' + m]).join('')}</section>
    <section class="col1"><h2 class="ch"><span class="num">3</span> Outputs</h2>${['o-cr', 'o-mv', 'o-cost', 'o-find'].map(o => N[o]).join('')}</section>
  </div>${demo}`;
  const z = S.cz || '.75', bad = new Set(r.F.filter(f => f.k !== 'ok').map(f => U(f.id)?.t).filter(Boolean));
  const agents = PTYPES.filter(t => t !== 'blast').map(t => `<details ${['truck', 'ex'].includes(t) ? 'open' : ''}><summary>${tile(t, 22)} ${esc(TYPES[t].n)} <span class="n num">${UNITS.filter(u => u.t === t && unitSt(u, sc, r)[0] === 'Working').length}/${UNITS.filter(u => u.t === t).length}</span></summary>${UNITS.filter(u => u.t === t).map(u => { const s = unitSt(u, sc, r), x = r.per[u.id]; return `<button class="ag" data-unit="${u.id}"><span class="row" style="justify-content:space-between;gap:6px"><b>${u.id}</b>${badge(s[0], s[1], s[2])}</span>${x ? `<span class="s muted">${x.util != null ? nf(x.util * 100) + '% busy' : ''}${x.t != null ? ' · ' + nf(x.t) + ' t' : ''}${x.m != null ? ' · ' + nf(x.m) + ' m' : ''}</span>` : u.why ? `<span class="s muted">${esc(s[0] === 'Ready' ? s[3] : u.why)}</span>` : ''}</button>`; }).join('')}</details>`).join('');
  const side = innerWidth > 1100;
  return (side ? '' : chPanel()) + head + `<div class="cwrap"><section class="cvs-card"><div class="row wrap tb"><div class="sg" role="group" aria-label="Zoom">${[['fit', 'Fit'], ['.75', '75%'], ['1', '100%']].map(([v, l]) => `<button aria-pressed="${String(z) === v}" data-cz="${v}">${l}</button>`).join('')}</div><span class="s muted">Drag a card to move it, tap it for settings. Drag a model's dot onto a machine to connect it; tap a dotted line to disconnect.</span><span class="sp"></span><button class="link s" data-act="relayout">Reset layout</button></div>
    <div class="cvs" id="cvs"><div class="sizer"><div class="plane" style="width:${PW}px;height:${PH}px">
      <svg class="wires" width="${PW}" height="${PH}" aria-hidden="true"></svg>
      ${['Process models', 'Machines, in the order the rock flows', 'Support', 'Outputs'].map((l, i) => `<span class="lane" style="left:${[40, 40, 40, 1880][i]}px;top:${[0, 268, 558, 0][i]}px">${l}</span>`).join('')}
      ${Object.entries(LAY).map(([id, [x, y]]) => { const p = (S.pos || {})[id] || [x, y]; return `<div class="cn ${bad.has(id.slice(2)) ? 'hot' : ''}" data-n="${id}" style="left:${p[0]}px;top:${p[1] + 18}px">${N[id]}${id[0] === 'm' ? `<span class="port ${sc.m[id.slice(2)] ? 'on' : ''}" data-port="${id.slice(2)}" title="Drag to ${esc(TG[id.slice(2)].map(t => TYPES[t.slice(2)].n).join(' or '))} to connect" aria-hidden="true"></span>` : ''}</div>`; }).join('')}
    </div></div></div></section>
    <aside class="agents card">${side ? chPanel() : ''}<h2>Agents</h2><p class="s muted">Every unit in "${esc(sc.n)}". Tap one for its details.</p>${agents}<p class="demo">Demo data. The mine, its machines and people are fictional.</p></aside></div>${demo}`;
};
/* Wires are drawn after layout, from the real card sizes. */
const drawWires = () => {
  const svg = $('.wires'); if (!svg) return; const sc = cur();
  const box = id => { const el = $(`.cn[data-n="${id}"]`); return el && { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }; };
  svg.innerHTML = EDGES.map(([a, b, model, sup]) => { const A = box(a), B = box(b); if (!A || !B) return '';
    const acx = A.x + A.w / 2, acy = A.y + A.h / 2, bcx = B.x + B.w / 2, bcy = B.y + B.h / 2; let p;
    if (Math.abs(bcx - acx) > Math.abs(bcy - acy) * 1.4 && (B.x > A.x + A.w || A.x > B.x + B.w)) { const x1 = bcx > acx ? A.x + A.w : A.x, x2 = bcx > acx ? B.x : B.x + B.w, c = (x2 - x1) / 2; p = [x1, acy, x1 + c, acy, x2 - c, bcy, x2, bcy]; }
    else { const y1 = bcy > acy ? A.y + A.h : A.y, y2 = bcy > acy ? B.y : B.y + B.h, c = (y2 - y1) / 2; p = [acx, y1, acx, y1 + c, bcx, y2 - c, bcx, y2]; }
    if (model && !sc.m[model]) return '';
    const cls = model ? 'w mon' : sup ? 'w sup' : 'w main';
    return `${model ? `<path class="hit" data-unlink="${model}" d="M${p[0]},${p[1]} C${p[2]},${p[3]} ${p[4]},${p[5]} ${p[6]},${p[7]}"><title>${esc(MODELS[model].n)} is connected. Tap the line to disconnect.</title></path>` : ''}<path class="${cls}" d="M${p[0]},${p[1]} C${p[2]},${p[3]} ${p[4]},${p[5]} ${p[6]},${p[7]}"/><circle class="${cls} dot" cx="${p[0]}" cy="${p[1]}" r="4"/><circle class="${cls} dot" cx="${p[6]}" cy="${p[7]}" r="4"/>`; }).join('');
};
const fitCanvas = () => { const c = $('#cvs'); if (!c) return; document.documentElement.style.setProperty('--top', $('#top').offsetHeight + 'px'); const z = (S.cz || '.75') !== 'fit' ? +(S.cz || .75) : Math.max(.35, Math.min(1, (c.clientWidth - 4 - (parseFloat(getComputedStyle(c).paddingLeft) || 0) - (parseFloat(getComputedStyle(c).paddingRight) || 0)) / PW)); const pl = c.querySelector('.plane'), sz = c.querySelector('.sizer'); pl.style.transform = `scale(${z})`; sz.style.width = PW * z + 'px'; sz.style.height = PH * z + 'px'; c.dataset.z = z; };

/* ---------- type dialog ---------- */
/* slider: bars rise in a wave behind the moving point, the faster the higher. Idea: React Bits WakeSlider (reactbits.dev), David Haz, MIT + Commons Clause.
   The real range input lies on top, so keyboard and screen readers work as before. */
const WVS = new WeakMap();
function wave(r) {
  const B = r.parentNode.querySelectorAll('i'), n = B.length; let w = WVS.get(r); if (!w) WVS.set(r, w = { h: r.dataset.w ? B[0].parentNode.querySelectorAll('i.on').length : null, v: 0, s: 0, t: 0, on: 0 });
  const step = now => { const to = (r.value - r.min) / (r.max - r.min) * n, dt = w.t && now ? Math.min(.04, (now - w.t) / 1000) / 8 : 0; w.t = now;
    if (w.h == null || !r.isConnected || matchMedia('(prefers-reduced-motion:reduce)').matches) { w.h = to; w.v = w.s = 0; }
    for (let k = 0; k < 8; k++) { w.v += (947 * (to - w.h) - 61.5 * w.v) * dt; w.h += w.v * dt; w.s += (w.v / n * 100 - w.s) * Math.min(1, 20 * dt); }
    const q = Math.min(1, Math.abs(w.s) / 170), amp = q * q * (3 - 2 * q), dir = Math.sign(w.s) || 1, R = 1.5 + 4.5 * amp, H = r.parentNode.clientHeight || 36, b = +r.style.getPropertyValue('--b') / 100 * n || 0;
    B.forEach((e, i) => { const d = i + .5 - w.h, x = d * dir < 0 ? R * 1.6 : R * .7, up = Math.abs(d) < x ? amp * Math.cos(Math.PI * d / 2 / x) ** 2 : 0; e.className = i < Math.round(b) ? 'bs' : i < Math.round(w.h) ? 'on' : ''; e.style.height = 10 + up * (H - 12) + 'px'; });
    if (Math.abs(to - w.h) > .01 || Math.abs(w.s) > 1) { w.on = 1; requestAnimationFrame(step); } else { w.on = 0; w.t = 0; w.h = to; w.v = w.s = 0; } };
  if (!w.on) step(0);
}
const typeDlg = t => {
  const sc = cur(), T = TYPES[t], p = sc.p[t], r = result(sc), us = UNITS.filter(u => u.t === t);
  const field = x => {
    const fx = S.ch && chFixed(t + '.' + x[0]), dis = fx ? 'disabled' : '', given = fx ? '<small class="strong">Given in this mission</small>' : '';
    if (Array.isArray(x[2])) return `<label class="field"><span>${esc(x[1])}</span><select data-param="${t}.${x[0]}">${x[2].map(o => `<option ${p[x[0]] === o ? 'selected' : ''}>${o}</option>`).join('')}</select><small class="muted">${esc(x[4])}</small></label>`;
    if (x[2] === 'toggle') return `<div class="field"><div class="row" style="justify-content:space-between"><span>${esc(x[1])}</span><button class="sw" role="switch" aria-checked="${!!p[x[0]]}" aria-label="${esc(x[1])}" data-tog="${t}.${x[0]}"><i></i></button></div><small class="muted">${esc(x[7])}</small></div>`;
    const bv = base().p[t][x[0]];
    return `<label class="field"><span class="row" style="justify-content:space-between"><span>${esc(x[1])}</span><b class="num strong">${p[x[0]]} ${esc(x[2] === '1–10' ? 'of 10' : x[2])}</b></span><span class="wk">${Array.from({ length: 36 }, (_, i) => `<i class="${i < Math.round((p[x[0]] - x[3]) / (x[4] - x[3]) * 36) ? 'on' : ''}"></i>`).join('')}<input type="range" data-w="1" ${dis} min="${x[3]}" max="${x[4]}" step="${x[5]}" value="${p[x[0]]}" data-param="${t}.${x[0]}" aria-label="${esc(x[1])} in ${esc(x[2])}"></span><span class="row s muted" style="justify-content:space-between"><span>${x[3]}</span>${bv !== p[x[0]] ? `<span>${BN()} ${bv}</span>` : ''}<span>${x[4]}</span></span>${given}<small class="muted">${esc(x[7])}</small></label>`;
  };
  dlg(`<div class="head"><div class="row" style="gap:10px">${tile(t, 40)}<div><span class="over">${sc.lock ? 'Baseline, locked' : esc(sc.n)}</span><h2>${esc(T.n)}</h2></div></div>${closeX}</div>
  ${chStrip()}<p class="muted">${esc(T.d)}</p><div class="col">${T.p.map(field).join('')}</div>
  ${us.length ? `<h3>Units</h3><ul class="units">${us.map(u => { const s = unitSt(u, sc, r); return `<li><span class="grow">${unitLk(u.id)} <span class="s muted">${esc(u.cls)}</span><br>${badge(s[0], s[1], s[2])}${s[3] ? ` <span class="s muted">${esc(s[3])}</span>` : ''}</span><button class="sw" role="switch" aria-checked="${!!sc.on[u.id]}" aria-label="${u.id} in service" data-on="${u.id}" ${S.ch && chUnitFixed(u, chM(S)) ? 'disabled title="Not available in this mission"' : ''}><i></i></button></li>`; }).join('')}</ul>` : ''}
  <div class="row"><button type="button" class="btn q" data-x>Done</button>${changed(t, sc) ? `<button type="button" class="link" data-resett="${t}">Back to ${BN()} values</button>` : ''}</div>`);
};
const unitDlg = id => {
  const u = U(id), sc = cur(), r = result(sc), s = unitSt(u, sc, r), x = r.per[id];
  const stat = x ? (u.t === 'truck' ? `${nf(x.t)} t in ${x.trips} trips · ${nf(x.util * 100)}% busy · waited ${nf(x.q)} min · ${nf(x.fuel)} L` : u.t === 'ex' ? `${nf(x.t)} t loaded at ${esc(x.face)} · ${nf(x.util * 100)}% busy · idle ${nf(x.idle)} min` : `${nf(x.m)} m in ${x.holes} holes · ${x.bits} bit change${x.bits === 1 ? '' : 's'}`) : '';
  const ev = r.L.filter(l => l.id === id);
  dlg(`<div class="head"><div class="row" style="gap:10px">${tile(u.t, 40)}<div><span class="over">${esc(TYPES[u.t].one || TYPES[u.t].n)}</span><h2>${esc(u.id)}</h2></div></div>${closeX}</div>
  <div class="row wrap">${badge(s[0], s[1], s[2])}${s[3] ? `<span class="s muted">${esc(s[3])}</span>` : ''}</div>
  <dl class="dl"><dt>Class</dt><dd>${esc(u.cls)}</dd>${u.face ? `<dt>Works at</dt><dd>${esc(FACES[u.face].n)}</dd>` : ''}${u.op ? `<dt>Operator today</dt><dd>${esc(u.op)}</dd>` : ''}<dt>Engine hours</dt><dd class="num">${nf(u.hrs)} h</dd><dt>Next service</dt><dd class="num">in ${u.svc} h</dd></dl>
  ${stat ? `<div class="note ok"><span><b>In "${esc(sc.n)}":</b> ${stat}</span></div>` : ''}
  ${ev.length ? `<h3>During the simulated shift</h3><ul class="tl">${ev.map(l => `<li><span class="num">${hhmm(l.m)}</span>${badge('', ...KIND[l.kind])}<span>${esc(l.t)}</span></li>`).join('')}</ul>` : ''}
  <h3>Status log</h3><ul class="tl">${u.log.map(l => `<li><span class="num">${l.d.slice(8)}.12 ${l.at}</span><span>${esc(l.e)} <span class="s muted">· ${esc(l.by)}</span></span></li>`).join('')}</ul>
  ${chStrip()}<div class="row wrap"><button type="button" class="btn sm q" data-type="${u.t}">${esc(TYPES[u.t].n)} settings</button><button type="button" class="btn sm" data-on="${u.id}" ${S.ch && chUnitFixed(u, chM(S)) ? 'disabled title="Not available in this mission"' : ''}>${sc.on[u.id] ? 'Take out of service' : 'Put in service'}</button></div>`);
};

/* ---------- page: results ---------- */
const KPI = [['moved', 'Material moved', 't', 1, 0], ['crushed', 'Ore crushed', 't', 1, 0], ['cu', 'Copper recovered', 't', 1, 1], ['cpt', 'Cost per tonne', 'IDR', 0, 0], ['fpt', 'Diesel per tonne', 'L', 0, 2], ['qpt', 'Truck wait per trip', 'min', 0, 1], ['tu', 'Truck utilisation', '%', 1, 0, 100], ['alerts', 'Vibration alerts', '', 0, 0]];
const METRIC = { moved: ['Material moved, running total', 'tonnes', 1], feed: ['Crusher feed', 'tonnes per hour', 1], q: ['Truck wait per truck', 'min per half hour', 0] };
const chart = (A, B, key) => { const [label, unit, good] = METRIC[key], d = key === 'q' ? 1 : 0;
  return ribbon({ id: 'shift', label, unit, good, height: 230, fmt: v => nf(v, d), data: result(B).S.map((x, i) => ({ l: `${hhmm(i * 30)}–${hhmm(i * 30 + 30)}`, t: hhmm(i * 30), v: x[key] })), ref: A.id === B.id ? null : { n: A.n, v: result(A).S.map(x => x[key]) } }); };
const results = () => {
  const A = SC(S.cmp), B = cur(), ra = result(A), rb = result(B);
  const tilek = ([k, l, u, good, dp, mul = 1]) => { const a = ra.k[k] * mul, b = rb.k[k] * mul, df = b - a, pc = a ? df / a * 100 : (b ? 100 : 0), same = Math.abs(pc) < .5, ok = good ? df > 0 : df < 0;
    return `<div class="kpi"><span class="l">${l}</span><span class="v">${u === 'IDR' ? '<small>IDR </small>' : ''}${nf(b, dp)}<small>${u && u !== 'IDR' ? ' ' + u : ''}</small></span><span class="x">${same ? '<span class="muted">same as</span>' : `<span class="delta ${ok ? 'up' : 'dn'}">${df > 0 ? '▲' : '▼'} ${a ? nf(Math.abs(pc), 1) + '%' : nf(Math.abs(df), dp)}</span>`} <span class="muted">${same ? '' : 'vs '}${nf(a, dp)}</span></span></div>`; };
  const costs = Object.keys(rb.k.cost), cmx = Math.max(...costs.map(c => Math.max(ra.k.cost[c], rb.k.cost[c])), 1), CL = { fuel: 'Diesel', power: 'Electricity', labour: 'Operators and crew', explosive: 'Explosives', bits: 'Drill bits' };
  const mach = Object.entries(rb.per).sort((x, y) => x[0].localeCompare(y[0]));
  return chPanel() + `<div class="title"><div><h1>Results</h1><p class="muted">The same 12-hour shift simulated for two scenarios.</p></div><div class="row wrap cmpbar">${scenPick('cur', 'Scenario')}<span class="muted">compared with</span>${scenPick('cmp', 'Reference')}</div></div>
  ${A.id === B.id ? '<div class="note a"><span>Both sides are the same scenario. Pick another reference to see the difference.</span></div>' : ''}
  <div class="kpis">${KPI.map(tilek).join('')}</div>
  <section class="card"><div class="head wrap"><h2>Over the shift</h2><div class="sg" role="group" aria-label="Metric">${Object.entries(METRIC).map(([k, m]) => `<button aria-pressed="${S.metric === k}" data-metric="${k}">${m[0].split(',')[0]}</button>`).join('')}</div></div>
    <div class="legend"><span><i class="lsw a"></i>${esc(A.n)}</span><span><i class="lsw b"></i>${esc(B.n)}</span><span class="muted">${esc(METRIC[S.metric][0])}, ${esc(METRIC[S.metric][1])}. Point at the chart, drag, or use the arrow keys to read each half hour.</span></div>
    ${chart(A, B, S.metric)}</section>
  <div class="g2"><section class="card"><h2>What held "${esc(B.n)}" back</h2><ul class="find">${rb.F.map(f => `<li>${badge(f.k === 'ok' ? 'OK' : f.k === 'bad' ? 'Problem' : 'Watch', ...KIND[f.k])}<span>${esc(f.t)} ${f.id ? unitLk(f.id) : ''}</span></li>`).join('')}</ul>
      <h3>Shift log</h3><ul class="tl">${rb.L.map(l => `<li><span class="num">${hhmm(l.m)}</span>${badge('', ...KIND[l.kind])}<span>${esc(l.t)} ${l.id ? unitLk(l.id) : ''}</span></li>`).join('') || '<li class="muted">Nothing unusual happened.</li>'}</ul></section>
    <section class="card"><h2>Cost of the shift</h2><div class="legend"><span><i class="lsw a"></i>${esc(A.n)}</span><span><i class="lsw b"></i>${esc(B.n)}</span></div>
      <ul class="cost">${costs.map(c => `<li><span>${CL[c]}</span><div class="bars"><i class="a" style="width:${ra.k.cost[c] / cmx * 100}%"></i><i class="b" style="width:${rb.k.cost[c] / cmx * 100}%"></i></div><span class="num s">${idr(rb.k.cost[c])}</span></li>`).join('')}</ul>
      <p class="s muted">Prices used: diesel ${nf(PRICE.fuel)} IDR/L, electricity ${nf(PRICE.power)} IDR/kWh, operator ${nf(PRICE.labour)} IDR/h, explosive ${nf(PRICE.explosive)} IDR/kg.</p></section></div>
  <section class="card"><h2>Machines in "${esc(B.n)}"</h2><table class="tbl stack"><thead><tr><th>Unit</th><th>Busy</th><th>Result</th><th>Waiting</th></tr></thead><tbody>${mach.map(([id, x]) => `<tr><td><span class="row" style="gap:8px">${tile(U(id).t, 26)}${unitLk(id)}</span></td><td><span class="ub"><i style="width:${Math.min(100, x.util * 100)}%"></i></span> <span class="num s">${nf(x.util * 100)}%</span></td><td class="num">${x.m != null ? nf(x.m) + ' m, ' + x.holes + ' holes' : nf(x.t) + ' t' + (x.trips != null ? ', ' + x.trips + ' trips' : '')}</td><td class="num">${x.q != null ? nf(x.q) + ' min' : x.idle != null ? nf(x.idle) + ' min idle' : '—'}</td></tr>`).join('')}</tbody></table></section>${demo}`;
};

/* ---------- page: fleet ---------- */
const fleet = () => {
  const sc = cur(), r = result(sc), q = S.fq.trim().toLowerCase();
  const list = UNITS.filter(u => (S.ft === 'all' || u.t === S.ft) && (!q || (u.id + ' ' + u.cls + ' ' + (u.op || '') + ' ' + (u.face ? FACES[u.face].n : '')).toLowerCase().includes(q)));
  const cnt = st => UNITS.filter(u => unitSt(u, sc, r)[0] === st).length;
  return chPanel() + `<div class="title"><div><h1>Fleet</h1><p class="muted">Every machine and crew at ${esc(ORG.site)}, as set in the scenario "${esc(sc.n)}".</p></div>${scenPick('cur', 'Scenario')}</div>
  <div class="kpis">${[['Working', 'green', '●'], ['No operator', 'orange', '!'], ['Down', 'red', '✕'], ['Standby', 'grey', '‖']].map(([l, c, i]) => `<div class="kpi"><span class="v">${cnt(l)}</span><span class="l">${badge(l, c, i)}</span></div>`).join('')}</div>
  <div class="row wrap" style="justify-content:space-between"><div class="chips" role="group">${[['all', 'All', UNITS.length]].concat(PTYPES.map(t => [t, TYPES[t].n, UNITS.filter(u => u.t === t).length])).map(([k, l, n]) => `<button class="chip" aria-pressed="${S.ft === k}" data-ft="${k}">${esc(l)}<span class="n">${n}</span></button>`).join('')}</div><input class="search" type="search" placeholder="Unit, operator or face" aria-label="Search the fleet" value="${esc(S.fq)}" data-in="fq"></div>
  <section class="card">${list.length ? `<table class="tbl stack"><thead><tr><th>Unit</th><th>Class</th><th>Works at</th><th>Operator</th><th>Status</th><th>Engine hours</th><th>Next service</th></tr></thead><tbody>${list.map(u => { const s = unitSt(u, sc, r); return `<tr><td><span class="row" style="gap:8px">${tile(u.t, 26)}${unitLk(u.id)}</span></td><td>${esc(u.cls)}</td><td>${u.face ? esc(FACES[u.face].n) : '—'}</td><td>${esc(u.op || '—')}</td><td>${badge(s[0], s[1], s[2])}</td><td class="num">${nf(u.hrs)}</td><td class="num ${u.svc < 50 ? 'strong' : ''}">${u.svc < 50 ? '! ' : ''}${u.svc} h</td></tr>`; }).join('')}</tbody></table>` : '<div class="empty"><p class="strong">No machine matches.</p><button class="btn sm q" data-act="clearf">Clear filters</button></div>'}</section>${demo}`;
};

/* ---------- challenge panel (src/challenge.js holds the missions) ---------- */
const gv = (g, v) => { const [, u, dp] = GOAL[g.key]; return (u === 'IDR' ? 'IDR ' : '') + nf(v, dp) + (u && u !== 'IDR' ? ' ' + u : ''); };
const chNow = () => chState(S, result(SC('ch')).k);
const chGoals = c => `<ul class="goals">${c.goals.map(g => `<li class="${g.ok ? 'ok' : ''}"><b aria-hidden="true">${g.ok ? '✓' : '○'}</b><span>${GOAL[g.key][0]} <b class="num strong">${gv(g, g.now)}</b><br><span class="s muted">Goal: ${g.key === 'alerts' ? 'none' : (g.op === '>=' ? 'at least ' : 'at most ') + gv(g, g.v)}${g.ok ? ', reached' : ''}</span></span></li>`).join('')}<li class="${c.over ? 'no' : ''}"><b aria-hidden="true">${c.over ? '!' : '·'}</b><span>Changes <b class="num strong">${c.diff.length} of ${c.m.max}</b>${c.over ? '<br><span class="s">Too many. Put one back to win.</span>' : ''}</span></li></ul>`;
const chStrip = () => { if (!S.ch) return ''; const c = chNow(); return `<div class="note ${c.won ? 'ok' : ''} chd"><div class="grow">${c.won ? '<b class="strong">Goal reached.</b> Close this to go on.' : `<b class="strong">${esc(c.m.n)}</b>`}${chGoals(c)}</div></div>`; };
const chPanel = () => { if (!S.ch) return ''; const c = chNow(), i = MISSIONS.indexOf(c.m), nx = MISSIONS[i + 1], done = S.chDone || {};
  return `<section class="card chal" aria-label="Challenge mode"><div class="row" style="justify-content:space-between"><span class="over">Challenge, optional</span><button class="link" data-act="chal">Leave</button></div>
  <div class="sg" role="group" aria-label="Missions">${MISSIONS.map((m, j) => `<button aria-pressed="${m === c.m}" data-mission="${m.id}" title="${esc(m.lv)}" aria-label="Mission ${j + 1}, ${esc(m.lv)}${done[m.id] ? ', done' : ''}">${j + 1}${done[m.id] ? ' ✓' : ''}</button>`).join('')}</div>
  <div class="chb"><div><span class="s muted">${esc(c.m.lv)}</span><h2>${esc(c.m.n)}</h2><p>${esc(c.m.d)}</p></div>
  <div>${chGoals(c)}</div>
  <div class="col" style="gap:10px">${c.won ? `<div class="note ok"><span><b class="strong">Goal reached with ${c.diff.length} change${c.diff.length > 1 ? 's' : ''}.</b> ${nx ? 'Try the next one, or look for another way.' : 'That was the hardest one. Well planned.'}</span></div>` : ''}
    ${c.m.hints.slice(0, S.ch.hint).map(h => `<p class="s">${esc(h)}</p>`).join('')}
    <div class="row wrap">${c.won && nx ? `<button class="btn sm" data-mission="${nx.id}">Next mission</button>` : ''}${!c.won && S.ch.hint < c.m.hints.length ? `<button class="btn sm q" data-act="hint">${S.ch.hint ? 'Another hint' : 'Give me a hint'}</button>` : ''}${c.diff.length ? `<button class="link s" data-mission="${c.m.id}">Start again</button>` : ''}</div>
    ${S.ch.tries.length ? `<details><summary>Your tries (${S.ch.tries.length})</summary><ul class="tries">${S.ch.tries.slice().reverse().map(t => `<li><b aria-hidden="true">${t.won ? '✓' : '·'}</b><span>${esc(t.t)}<br><span class="s muted num">${c.goals.map((g, k) => g.key === 'alerts' ? '' : gv(g, t.v[k])).filter(Boolean).join(' · ')}${t.won ? ', goal reached' : ''}</span></span></li>`).join('')}</ul></details>` : ''}</div></div></section>`; };
/* a new plan is noted once, right after it is simulated */
const chTick = () => { if (!S.ch) return; const c = chNow(), sig = c.diff.join(', '); if (sig === S.ch.sig) return; S.ch.sig = sig; if (!sig) return; S.ch.tries = S.ch.tries.filter(t => t.t !== sig).concat({ t: sig, v: c.goals.map(g => g.now), won: c.won }).slice(-6); if (c.won) { S.chDone = S.chDone || {}; S.chDone[c.m.id] = Math.min(c.diff.length, S.chDone[c.m.id] || 99); } };
const chGo = msg => { save(); if (route() !== 'flow') location.hash = 'flow'; else safe(); scrollTo?.(0, 0); if (msg) toast(msg); };

/* ---------- render ---------- */
const labelCells = () => $$('.stack td:not([data-l])').forEach(c => { c.dataset.l = c.closest('table').tHead?.rows[0].cells[c.cellIndex]?.textContent || ''; });
const render = () => { applyTheme(); shell(); const r = route(); $('#view').innerHTML = r === 'results' ? results() : r === 'fleet' ? fleet() : flow(); labelCells(); fitCanvas(); drawWires(); save(); };
const safe = () => { try { chTick(); render(); } catch (e) { console.error(e); $('#view').innerHTML = `<div class="note d"><span>Something went wrong: ${esc(e.message)} <button class="link" data-act="reset">Reset demo data</button></span></div>`; } };
const reopen = () => { const d = $('#dlg'); if (!d.open) return; const t = d.dataset.t, u = d.dataset.u; if (t) typeDlg(t); else if (u) unitDlg(u); };
const openType = t => { $('#dlg').dataset.t = t; $('#dlg').dataset.u = ''; typeDlg(t); };
const openUnit = id => { $('#dlg').dataset.u = id; $('#dlg').dataset.t = ''; unitDlg(id); };

document.addEventListener('click', e => {
  if (dragged) { dragged = false; e.preventDefault(); return; }
  if (e.target.getAttribute && e.target.dataset?.unlink) { snap(); const sc = editable(); sc.m[e.target.dataset.unlink] = false; save(); safe(); return toast(`${MODELS[e.target.dataset.unlink].n} disconnected.`, true); }
  const t = e.target, b = t.closest('button,a'), d = b?.dataset || {};
  if (pop && !t.closest('.pop') && d.pop !== pop) { pop = null; if (!b) return safe(); }
  if (!b) return;
  if (b.hasAttribute('data-x')) { $('#dlg').close(); return; }
  if (d.pop) { pop = pop === d.pop ? null : d.pop; return safe(); }
  if (d.theme != null) { S.theme = d.theme; pop = null; return safe(); }
  if (d.set) { const [k, id] = d.set.split(':'); S[k] = id; pop = null; save(); return safe(); }
  if (d.type) return openType(d.type);
  if (d.unit) return openUnit(d.unit);
  if (d.model) { snap(); const sc = editable(); sc.m[d.model] = !sc.m[d.model]; save(); safe(); return toast(`${MODELS[d.model].n} ${sc.m[d.model] ? 'on' : 'off'}. Shift simulated again.`, true); }
  if (d.tog) { const [ty, k] = d.tog.split('.'); snap(); const sc = editable(); sc.p[ty][k] = sc.p[ty][k] ? 0 : 1; save(); safe(); return reopen(); }
  if (d.on) { snap(); const sc = editable(); sc.on[d.on] = !sc.on[d.on]; save(); safe(); reopen(); return toast(`${d.on} ${sc.on[d.on] ? 'in service' : 'out of service'} in "${sc.n}".`, true); }
  if (d.resett) { snap(); const sc = editable(); sc.p[d.resett] = clone(base().p[d.resett]); UNITS.filter(u => u.t === d.resett).forEach(u => sc.on[u.id] = base().on[u.id]); save(); safe(); reopen(); return toast(`Back to ${BN()} values.`, true); }
  if (d.metric) { S.metric = d.metric; return safe(); }
  if (d.ft) { S.ft = d.ft; return safe(); }
  if (d.view) { S.view = d.view; return safe(); }
  if (d.cz) { S.cz = d.cz; return safe(); }
  if (d.act === 'relayout') { S.pos = {}; return safe(); }
  const a = d.act;
  if (a === 'dup') { snap(); const sc = cur(), c = { ...clone(sc), id: 's' + Date.now().toString(36), n: 'Copy of ' + sc.n, lock: false }; S.scen.push(c); S.cur = c.id; pop = null; save(); safe(); return toast(`Made "${c.n}".`, true); }
  if (a === 'chal') { pop = null; if (S.ch) { chLeave(S); save(); safe(); return toast('Challenge mode is off. Your own scenarios are back.'); } chStart(S, MISSIONS.find(m => !S.chDone?.[m.id])?.id); return chGo('Challenge mode is on. Leave whenever you like; your own scenarios are kept.'); }
  if (d.mission) { chStart(S, d.mission); return chGo(''); }
  if (a === 'hint') { S.ch.hint++; safe(); return $('[data-act="hint"]')?.focus(); }
  if (a === 'clearf') { S.ft = 'all'; S.fq = ''; return safe(); }
  if (a === 'reset') { snap(); const th = S.theme; S = fresh(); S.theme = th; pop = null; save(); safe(); return toast('Demo data reset.', true); }
});
let qT, drag = null, dragged = false;
/* Drag cards on the canvas; a move of a few pixels counts as a drag, not a tap. */
let link = null;
const planeXY = e => { const pl = $('.plane').getBoundingClientRect(), z = +$('#cvs').dataset.z || 1; return [(e.clientX - pl.left) / z, (e.clientY - pl.top) / z]; };
document.addEventListener('pointerdown', e => { const pt = e.target.closest('.port'); if (!pt) return; e.preventDefault(); e.stopImmediatePropagation(); const n = pt.closest('.cn'); link = { m: pt.dataset.port, x: n.offsetLeft + n.offsetWidth / 2, y: n.offsetTop + n.offsetHeight }; }, true);
document.addEventListener('pointermove', e => { if (!link) return; const [x, y] = planeXY(e); let t = $('#tmpw'); if (!t) { $('.wires').insertAdjacentHTML('beforeend', '<path id="tmpw" class="w mon"/>'); t = $('#tmpw'); } t.setAttribute('d', `M${link.x},${link.y} C${link.x},${(link.y + y) / 2} ${x},${(link.y + y) / 2} ${x},${y}`); $$('.cn').forEach(c => c.classList.toggle('tgt', TG[link.m].includes(c.dataset.n))); });
document.addEventListener('pointerup', e => { if (!link) return; const m = link.m; link = null; dragged = true; setTimeout(() => dragged = false, 50); $('#tmpw')?.remove(); $$('.cn.tgt').forEach(c => c.classList.remove('tgt')); const n = document.elementFromPoint?.(e.clientX, e.clientY)?.closest('.cn'); if (!n) return; if (!TG[m].includes(n.dataset.n)) return toast(`${MODELS[m].n} works on ${TG[m].map(t => TYPES[t.slice(2)].n).join(' or ')}, not ${n.dataset.n[0] === 't' ? TYPES[n.dataset.n.slice(2)].n : 'that card'}.`); snap(); const sc = editable(); if (sc.m[m]) return; sc.m[m] = true; save(); safe(); toast(`${MODELS[m].n} connected. Shift simulated again.`, true); }, true);
document.addEventListener('pointerdown', e => { const n = e.target.closest('.cn'); if (!n || e.target.closest('.sw,.lk,input,select')) return; drag = { n, x: e.clientX, y: e.clientY, l: n.offsetLeft, t: n.offsetTop, z: +$('#cvs').dataset.z || 1, moved: false }; });
document.addEventListener('pointermove', e => { if (!drag) return; const dx = (e.clientX - drag.x) / drag.z, dy = (e.clientY - drag.y) / drag.z; if (!drag.moved && Math.hypot(dx, dy) < 5) return; drag.moved = true; drag.n.classList.add('drag'); drag.n.style.left = Math.max(0, Math.min(PW - 60, drag.l + dx)) + 'px'; drag.n.style.top = Math.max(18, Math.min(PH - 60, drag.t + dy)) + 'px'; drawWires(); });
document.addEventListener('pointerup', () => { if (!drag) return; if (drag.moved) { dragged = true; setTimeout(() => dragged = false, 50); S.pos = S.pos || {}; S.pos[drag.n.dataset.n] = [drag.n.offsetLeft, drag.n.offsetTop - 18]; drag.n.classList.remove('drag'); save(); } drag = null; });
let wideW = innerWidth > 1100; addEventListener('resize', () => { const n = innerWidth > 1100; if (n !== wideW) { wideW = n; if (S.ch) safe(); } fitCanvas(); });
document.addEventListener('input', e => { const el = e.target;
  if (el.dataset.in === 'fq') { clearTimeout(qT); qT = setTimeout(() => { S.fq = el.value; safe(); const f = $('[data-in="fq"]'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }, 200); }
  if (el.dataset.param && el.type === 'range') { wave(el); const [ty, k] = el.dataset.param.split('.'); const lab = el.closest('.field')?.querySelector('b'); const x = TYPES[ty].p.find(p => p[0] === k); if (lab) lab.textContent = el.value + ' ' + (x[2] === '1–10' ? 'of 10' : x[2]); } });
document.addEventListener('change', e => { const el = e.target; if (!el.dataset.param) return; const [ty, k] = el.dataset.param.split('.'); snap(); const sc = editable(); sc.p[ty][k] = el.type === 'range' ? +el.value : el.value; save(); safe(); reopen(); const f = $(`[data-param="${ty}.${k}"]`); f?.focus(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && pop) { pop = null; safe(); } });
addEventListener('hashchange', () => { pop = null; if ($('#dlg').open) $('#dlg').close(); safe(); scrollTo?.(0, 0); });
try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme); } catch (e) { }
safe();
}
