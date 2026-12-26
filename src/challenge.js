/* ---------- challenge mode: optional, off until someone switches it on ----------
   Five missions from very easy to hard, in any order. The simulator is the same; a mission only adds a starting point, a goal and a limit on changes.
   No points and no ranking: you only see your own tries. Leaving removes the mission's two scenarios and puts back what was open before. */
const MISSIONS = [
  { id: 'loader', n: 'Bring the fourth excavator back', lv: 'Very easy', max: 1, goals: [['moved', '>=', 70000]], free: ['EX-04'],
    d: 'The workshop has just repaired excavator EX-04, but it is still parked. Move more material this shift.', hints: ['One switch is enough.', 'Open Excavators on this page and put EX-04 in service.'] },
  { id: 'rain', n: 'Keep the pit working in the rain', lv: 'Easy', max: 2, goals: [['moved', '>=', 55000]], set: s => { s.p.site.rain = 10; s.p.site.road = 5; },
    d: 'It rains 10 mm/h all day. Water fills the lowest face and one excavator has to stop.', hints: ['Look at "What held the shift back". Where does the water go?', 'Open Water pumps and raise the flow as far as it goes.'] },
  { id: 'copper', n: 'More copper from the same mine', lv: 'Medium', max: 2, goals: [['cu', '>=', 175]],
    d: 'A dry, normal day. The plant can take more ore than it gets.', hints: ['Trucks wait at the crusher. It may be the narrowest point.', 'Give the crusher more capacity. Then help more ore reach it: heavier loads, or no lunch stop.'] },
  { id: 'cost', n: 'Cheaper, without cutting corners', lv: 'Harder', max: 2, goals: [['cpt', '<=', 14000], ['moved', '>=', 60000], ['metres', '>=', 1000], ['alerts', '<=', 0]],
    d: 'Bring the cost per tonne down. Tomorrow still needs drilled holes, and the village must not feel the blast.', hints: ['Open Results and look at "Cost of the shift". Which bar is the longest?', 'Use less explosive: a lower powder factor or a tighter pattern. Then find a little more tonnage.'] },
  { id: 'storm', n: 'A storm day that still pays', lv: 'Hard', max: 3, goals: [['cu', '>=', 155], ['cpt', '<=', 15000], ['metres', '>=', 1000], ['alerts', '<=', 0]], set: s => { s.p.site.rain = 10; s.p.site.road = 5; },
    d: 'Rain again, and this time both copper and cost count.', hints: ['Everything you need was in the earlier missions.', 'Stop the flooding first, then the explosive bill, then get a little more ore to the crusher.'] },
];
const GOAL = { moved: ['Material moved', 't', 0], cu: ['Copper recovered', 't', 1], cpt: ['Cost per tonne', 'IDR', 0], metres: ['Metres drilled', 'm', 0], alerts: ['Vibration alerts', '', 0] };
const chM = s => s.ch && MISSIONS.find(m => m.id === s.ch.id);
const chFixed = key => /^site\.|\.skill$|^plant\.rec$/.test(key); // weather, rock, people's skill and plant recovery are given
const chUnitFixed = (u, m) => /^down|in workshop/i.test(u.why || '') && !(m.free || []).includes(u.id);
const chScen = (m, id, n, lock) => { const s = defaults(); m.set?.(s); return { id, n, d: m.n, lock, ...s }; };
function chLeave(s) { if (!s.ch) return; const { cur, cmp } = s.ch.back; delete s.ch; s.scen = s.scen.filter(x => x.id !== 'ch0' && x.id !== 'ch'); const has = id => s.scen.some(x => x.id === id); s.cur = has(cur) ? cur : s.scen[0].id; s.cmp = has(cmp) ? cmp : s.scen[0].id; }
function chStart(s, id) { const m = MISSIONS.find(x => x.id === id) || MISSIONS[0], back = s.ch ? s.ch.back : { cur: s.cur, cmp: s.cmp }; s.scen = s.scen.filter(x => x.id !== 'ch0' && x.id !== 'ch'); s.scen.push(chScen(m, 'ch0', 'Mission start', true), chScen(m, 'ch', 'Your plan', false)); s.cur = 'ch'; s.cmp = 'ch0'; s.ch = { id: m.id, back, hint: 0, tries: [], sig: '' }; }
/* every lever that differs from the start counts as one change */
function chDiff(a, b) { const o = []; for (const t in TYPES) for (const x of TYPES[t].p) if (a.p[t][x[0]] !== b.p[t][x[0]]) o.push(x[2] === 'toggle' ? `${x[1]} ${b.p[t][x[0]] ? 'on' : 'off'}` : `${x[1]} ${b.p[t][x[0]]}`); for (const k in MODELS) if (a.m[k] !== b.m[k]) o.push(`${MODELS[k].n} ${b.m[k] ? 'on' : 'off'}`); for (const u of UNITS) if (a.on[u.id] !== b.on[u.id]) o.push(`${u.id} ${b.on[u.id] ? 'in service' : 'out of service'}`); return o; }
function chState(s, k) { const m = chM(s), diff = chDiff(s.scen.find(x => x.id === 'ch0'), s.scen.find(x => x.id === 'ch')), goals = m.goals.map(([key, op, v]) => ({ key, op, v, now: k[key], ok: op === '>=' ? k[key] >= v : k[key] <= v })); return { m, diff, goals, over: diff.length > m.max, won: diff.length > 0 && diff.length <= m.max && goals.every(g => g.ok) }; }
