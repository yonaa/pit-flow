/* PitFlow data library. Everything here is fictional: the company, the pit, the people, the machines and the numbers.
   Seeded so every load gives the same fleet, history and simulation. */
const ORG = { n: 'Sela Ridge Mining', site: 'Bukit Sela pit', product: 'copper' };
const TODAY = '2026-12-22';
const SHIFT = { start: 6, mins: 720 }; // day shift 06:00 to 18:00
const rng = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const PRICE = { fuel: 15200, power: 1450, labour: 210000, explosive: 18000, bit: 95e6 }; // IDR
const hhmm = m => { const t = SHIFT.start * 60 + Math.round(m); return String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };

/* Faces the excavators dig at. Distances and ramp grades are to the crusher, the ROM stockpile and the waste dump. */
const FACES = {
  F1: { n: 'North 212', ore: .55, inv: 38000, cr: [3.2, 8], rom: [1.9, 7], wd: [2.1, 6], grade: .62 },
  F2: { n: 'East 224', ore: .30, inv: 52000, cr: [4.1, 9], rom: [2.6, 8], wd: [1.6, 5], grade: .48 },
  F3: { n: 'South sump 200', ore: .80, inv: 9000, cr: [4.8, 10], rom: [3.1, 9], wd: [2.8, 7], grade: .81, low: true },
  F4: { n: 'West 236', ore: .05, inv: 60000, cr: [3.6, 7], rom: [2.4, 6], wd: [1.2, 5], grade: .30 },
};

/* Agent types. p = parameters the user can set for the whole fleet of that type:
   [key, label, unit, min, max, step, default, help]  or  [key, label, [options], default, help] */
const TYPES = {
  site: { n: 'Site conditions', code: 'ST', hue: 'grey', d: 'Weather, rock and limits that every machine works under.', p: [
    ['rain', 'Rain', 'mm/h', 0, 20, 1, 0, 'Wet roads slow trucks; water in the sump floods the lowest face unless the pumps keep up.'],
    ['road', 'Haul road condition', '1–10', 1, 10, 1, 7, 'Grading and watering. Lower means more rolling resistance and slower trucks.'],
    ['hard', 'Rock hardness', 'Mohs', 3, 8, .5, 6, 'Harder rock drills slower and wears bits faster.'],
    ['ppv', 'Vibration limit at the village', 'mm/s', 2, 20, 1, 10, 'Peak particle velocity allowed at the nearest houses, 450 m away.'],
  ] },
  drill: { n: 'Drill rigs', one: 'Drill rig', code: 'DR', hue: 'orange', d: 'Drill blast holes ahead of the excavators. Holes are charged and fired at 12:00.', p: [
    ['rpm', 'Rotation speed', 'RPM', 50, 150, 5, 90, 'Faster rotation drills faster but wears the bit faster.'],
    ['feed', 'Feed pressure', 'kN', 80, 300, 10, 180, 'Downward force on the bit.'],
    ['depth', 'Hole depth', 'm', 8, 16, 1, 12, 'Bench height plus subdrill. Deeper holes give more tonnes per hole.'],
    ['bit', 'Bit type', ['Tricone', 'PDC', 'Hammer'], 'Tricone', 'PDC drills 25% faster in soft rock but wears twice as fast above hardness 6.'],
    ['skill', 'Operator skill', '1–10', 1, 10, 1, 7, 'Affects drilling rate and errors.'],
  ] },
  blast: { n: 'Blasting', one: 'Blast crew', code: 'BL', hue: 'red', d: 'Charges the drilled holes and fires them at 12:00.', p: [
    ['pf', 'Powder factor', 'kg/t', .2, .6, .05, .35, 'Explosive per tonne of rock. More breaks rock finer and loads faster, but shakes more.'],
    ['burden', 'Burden × spacing', 'm', 5, 9, .5, 7, 'Square pattern. Wider patterns give more tonnes per hole and coarser rock.'],
  ] },
  ex: { n: 'Excavators', one: 'Excavator', code: 'EX', hue: 'blue', d: 'Load trucks at the faces. One excavator per face.', p: [
    ['bucket', 'Bucket size', 'm³', 12, 30, 1, 22, 'Bigger bucket means fewer passes per truck.'],
    ['cycle', 'Swing cycle', 's', 24, 42, 1, 30, 'Dig, swing, dump, return.'],
    ['skill', 'Operator skill', '1–10', 1, 10, 1, 7, 'Affects bucket fill and cycle time.'],
  ] },
  truck: { n: 'Haul trucks', one: 'Haul truck', code: 'HT', hue: 'purple', d: 'Carry ore to the crusher and waste to the dump.', p: [
    ['payload', 'Payload', 't', 150, 240, 10, 220, 'Load per trip. Heavier trucks climb the ramp slower.'],
    ['vmax', 'Speed limit, loaded', 'km/h', 20, 50, 1, 35, 'Site speed limit on flat haul road. Ramps are limited by engine power.'],
    ['skill', 'Operator skill', '1–10', 1, 10, 1, 7, 'Affects spotting time at the excavator and the crusher.'],
    ['auto', 'Autonomous haulage', 'toggle', 0, 1, 1, 0, 'Driverless trucks: no operator needed, steadier speed, 10% lower speed limit.'],
  ] },
  crew: { n: 'Operators', one: 'Operator crew', code: 'OP', hue: 'green', d: 'People to run the drills, excavators and trucks on this shift.', p: [
    ['ops', 'Operators on shift', 'people', 10, 30, 1, 22, 'Machines without an operator stay parked. Excavators are staffed first, then trucks, then drills.'],
  ] },
  pump: { n: 'Water pumps', one: 'Water pump', code: 'WP', hue: 'indigo', d: 'Keep the sump at South 200 dry.', p: [
    ['flow', 'Flow per pump', 'm³/h', 100, 600, 50, 350, 'Rain on the 12 ha catchment drains to the sump.'],
  ] },
  crusher: { n: 'Crusher', one: 'Primary crusher', code: 'CR', hue: 'grey', d: 'Breaks ore for the conveyor. Trucks dump into a 400 t bin.', p: [
    ['cap', 'Crusher capacity', 't/h', 1500, 4000, 100, 2600, 'How fast the crusher empties its bin.'],
  ] },
  plant: { n: 'Conveyor & plant', one: 'Conveyor & concentrator', code: 'PL', hue: 'green', d: 'Overland conveyor to the concentrator, which recovers copper from the ore.', p: [
    ['belt', 'Belt speed', 'm/s', 2, 6, .5, 4, 'Conveyor capacity is belt speed × 0.2 t per metre.'],
    ['rec', 'Plant recovery', '%', 80, 95, 1, 88, 'Share of the copper in the ore that ends up in concentrate.'],
  ] },
};
const PTYPES = ['drill', 'blast', 'ex', 'truck', 'crew', 'pump', 'crusher', 'plant']; // with units in the fleet

/* Process models: rules the simulation can switch on. */
const MODELS = {
  dispatch: { n: 'Crusher dispatch', d: 'Sends ore to the ROM stockpile when trucks pile up at the crusher.', f: m => `If ${m ? 2 : '–'} or more trucks wait at the crusher, the next ore truck tips at the ROM stockpile instead.` },
  route: { n: 'Route optimizer', d: 'Sends each empty truck to the excavator where it will wait least.', f: () => 'Pick the face with the lowest: trucks queued × load time + time left on the truck being loaded + empty travel.' },
  maint: { n: 'Maintenance scheduler', d: 'Predicts failures and plans bit changes.', f: () => 'Breakdown rate × 0.4. Bit changes take 15 min instead of 40.' },
  blastcalc: { n: 'Blast pattern calculator', d: 'Keeps ground vibration under the limit.', f: () => 'PPV = 1140 × (D / √Q)^−1.6, D = 450 m. If PPV is over the limit, each hole is fired in two decks (Q ÷ 2).' },
  energy: { n: 'Energy model', d: 'Idles the crusher when its bin is empty.', f: () => 'Crusher draws 300 kW when running empty; 60 kW after 5 min with an empty bin.' },
  shift: { n: 'Shift manager', d: 'Hot-seat changes instead of a fleet-wide lunch stop.', f: () => 'Without it, every machine stops 12:00–12:30. With it, 3 extra relief operators rotate through the machines.' },
};

/* The fleet. Units are fictional; classes are generic. */
const NAMES = ['Agus Pratama', 'Bayu Saputra', 'Citra Lestari', 'Dewi Anggraini', 'Eko Nugroho', 'Fajar Hidayat', 'Galih Permana', 'Hana Wulandari', 'Irfan Maulana', 'Joko Susilo', 'Kartika Sari', 'Lukman Hakim', 'Maya Puspita', 'Nanda Rizki', 'Oki Firmansyah', 'Putri Ayu', 'Rudi Hartono', 'Sinta Maharani', 'Teguh Wibowo', 'Umar Said', 'Vina Oktavia', 'Wahyu Setiawan', 'Yogi Ramadhan', 'Zahra Amelia', 'Arif Budiman', 'Bella Safitri', 'Candra Wijaya', 'Dimas Aditya'];
const UNITS = (() => {
  const R = rng(4242), u = []; let opi = 0, add = (t, id, cls, extra = {}) => u.push({ t, id, cls, hrs: Math.round(3000 + R() * 26000), svc: Math.round(20 + R() * 480), ...extra });
  ['F1', 'F2', 'F3', 'F1', 'F2'].forEach((f, i) => add('drill', 'DR-0' + (i + 1), 'Rotary blasthole drill, 250 mm', { face: f, on: i !== 4, why: i === 4 ? 'In workshop: mast hydraulics' : '' }));
  add('blast', 'BL-A', 'Blast crew, 6 people + bulk truck', { face: 'F1', on: true });
  ['F1', 'F2', 'F3', 'F4'].forEach((f, i) => add('ex', 'EX-0' + (i + 1), 'Hydraulic excavator, 22 m³', { face: f, on: i !== 3, why: i === 3 ? 'Down: track frame repair' : '' }));
  for (let i = 1; i <= 16; i++) add('truck', 'HT-' + String(i).padStart(2, '0'), 'Rigid haul truck, 220 t', { on: i <= 14, why: i > 14 ? 'Spare, parked at workshop' : '' });
  add('crew', 'OP-D', 'Day shift operators', { on: true });
  ['WP-01', 'WP-02', 'WP-03'].forEach((id, i) => add('pump', id, 'Diesel sump pump', { on: i < 2, why: i === 2 ? 'Standby' : '' }));
  add('crusher', 'CR-01', 'Gyratory crusher, 400 t bin', { on: true });
  add('plant', 'PL-01', 'Overland conveyor + concentrator', { on: true });
  // status log per unit, last 3 days
  const ev = { drill: ['Bit changed', 'Moved to next pattern', 'Hole deviation check passed', 'Greased mast', 'Pre-start inspection'], ex: ['Bucket teeth replaced', 'Moved to new face', 'Pre-start inspection', 'Greased slew ring', 'Waited for trucks 18 min'], truck: ['Tyre pressure check', 'Refuelled 1,900 L', 'Pre-start inspection', 'Waited at crusher 22 min', 'Speed alert on ramp 3'], blast: ['Pattern charged', 'Fired 36 holes', 'Misfire cleared'], crew: ['Toolbox talk: ramp safety', 'Fatigue check', 'Two operators on leave'], pump: ['Sump level 1.2 m', 'Started', 'Stopped: sump dry'], crusher: ['Liner check', 'Bin cleared of oversize', 'Choke fed 40 min'], plant: ['Belt alignment checked', 'Recovery 88.4%', 'Mill relined'] };
  u.forEach(x => { const e = ev[x.t]; x.log = Array.from({ length: 4 }, (_, i) => ({ d: ['2026-12-22', '2026-12-21', '2026-12-21', '2026-12-20'][i], at: String(6 + Math.floor(R() * 12)).padStart(2, '0') + ':' + String(Math.floor(R() * 6) * 10).padStart(2, '0'), e: e[Math.floor(R() * e.length)], by: NAMES[Math.floor(R() * NAMES.length)] })); if (x.why) x.log.unshift({ d: TODAY, at: '05:40', e: x.why, by: 'Workshop' }); if (['drill', 'ex', 'truck'].includes(x.t)) x.op = NAMES[opi++ % NAMES.length]; });
  return u;
})();
const U = id => UNITS.find(x => x.id === id);

/* Scenarios: a full copy of every parameter, model switch and unit on/off. */
const defaults = () => ({ p: Object.fromEntries(Object.entries(TYPES).map(([t, k]) => [t, Object.fromEntries(k.p.map(x => [x[0], Array.isArray(x[2]) ? x[3] : x[6]]))])), m: Object.fromEntries(Object.keys(MODELS).map(k => [k, false])), on: Object.fromEntries(UNITS.map(x => [x.id, x.on])) });
const SEED_SCEN = (() => {
  const b = defaults(), wet = defaults(), more = defaults(), smart = defaults();
  wet.p.site.rain = 8; wet.p.site.road = 5;
  more.on['HT-15'] = more.on['HT-16'] = true; more.p.crew.ops = 24;
  Object.keys(smart.m).forEach(k => smart.m[k] = true);
  return [
    { id: 'base', n: 'Baseline day shift', d: 'Today as planned: 14 trucks, 3 excavators, 4 drills, no models.', lock: true, ...b },
    { id: 'wet', n: 'Wet season afternoon', d: 'Rain 8 mm/h, road condition 5.', ...wet },
    { id: 'more', n: 'Two spare trucks in', d: 'HT-15 and HT-16 back in service, 2 more operators.', ...more },
    { id: 'smart', n: 'All models on', d: 'Every process model switched on.', ...smart },
  ];
})();

/* ---------- the simulation ---------- */
/* Minute-by-minute model of one 12-hour shift. Deterministic for a given scenario. */
function simulate(sc) {
  const R = rng(99), P = sc.p, M = sc.m, site = P.site, on = id => sc.on[id];
  const L = [], log = (m, t, kind = 'info', id = '') => L.push({ m, t, kind, id });
  const rr = .02 + (10 - site.road) * .004 + Math.min(.02, site.rain * .002), wet = site.rain > 4 ? .85 : 1;
  const tr = P.truck, auto = !!tr.auto, vlim = tr.vmax * (auto ? .9 : 1) * wet;
  const travel = ([km, g], loaded) => { // minutes
    const mass = 165 + (loaded ? tr.payload : 0), F = mass * 9.81 * ((loaded ? g : -g) / 100 + rr);
    const v = Math.min(vlim / 3.6, loaded ? 1800 * .8 / Math.max(F, 1) : 30 * wet / 3.6);
    return km * 1000 / v / 60 + (auto ? .5 : 1.4 - tr.skill * .07);
  };
  // staff the machines
  let ops = P.crew.ops;
  const want = UNITS.filter(u => on(u.id) && ['ex', 'truck', 'drill'].includes(u.t));
  const staffed = new Set(), parked = [];
  ['ex', 'truck', 'drill'].forEach(t => want.filter(u => u.t === t).forEach(u => { if (t === 'truck' && auto) staffed.add(u.id); else if (ops > 0) { ops--; staffed.add(u.id); } else parked.push(u.id); }));
  if (parked.length) log(0, `${parked.length} machine${parked.length > 1 ? 's' : ''} parked with no operator: ${parked.join(', ')}.`, 'warn', parked[0]);
  const run = id => on(id) && staffed.has(id);
  // excavators
  const exP = P.ex, passes = Math.ceil(tr.payload / (exP.bucket * 1.8 * (.75 + exP.skill * .02) * (P.blast.pf >= .4 ? 1.05 : 1))), loadT = passes * exP.cycle * (1.15 - exP.skill * .02) / 60;
  const faces = Object.fromEntries(Object.entries(FACES).map(([k, f]) => [k, { ...f, k, inv: f.inv, holes: 0, flooded: false }]));
  const sh = UNITS.filter(u => u.t === 'ex' && run(u.id)).map(u => ({ id: u.id, f: faces[u.face], busy: 0, q: [], down: 0, work: 0, t: 0, idle: 0 }));
  if (!sh.length) log(0, 'No excavator is working, so nothing is moved.', 'bad');
  // drills
  const dr = P.drill, bitF = { Tricone: [1, 1], PDC: [1.25, site.hard > 6 ? 2 : 1], Hammer: [1.15, 1.3] }[dr.bit];
  const pen = 30 * Math.sqrt(dr.rpm / 90) * Math.pow(dr.feed / 180, .7) * Math.pow(6 / site.hard, 1.3) * bitF[0] * (.79 + dr.skill * .03); // m/h
  const wearH = 2 * (dr.rpm / 90) * Math.pow(site.hard / 6, 1.5) * bitF[1] * 6; // % per hour of drilling
  const drills = UNITS.filter(u => u.t === 'drill' && run(u.id)).map(u => ({ id: u.id, f: faces[u.face], prog: 0, wear: R() * 60, down: 0, holes: 0, m: 0, bits: 0 }));
  const tPerHole = P.blast.burden ** 2 * dr.depth * 2.6;
  // trucks
  const trucks = UNITS.filter(u => u.t === 'truck' && run(u.id)).map((u, i) => ({ id: u.id, st: 'empty', t: 2 + i * 1.5, s: sh.length ? sh[i % sh.length] : null, load: 0, ore: false, dest: '', q: 0, moved: 0, trips: 0, fuel: 0, down: 0, busy: 0 }));
  const pumps = UNITS.filter(u => u.t === 'pump' && on(u.id)).length * P.pump.flow;
  const crCap = on('CR-01') ? P.crusher.cap : 0, cvCap = on('PL-01') ? P.plant.belt * 3600 * .2 : 0, feedCap = Math.min(crCap, cvCap);
  let bin = 0, crushed = 0, cu = 0, gradeSum = 0, rom = 0, waste = 0, sump = 0, kwh = 0, emptyMin = 0, alerts = 0, explosive = 0, bitsCost = 0;
  const S = [], hz = (M.maint ? .4 : 1) * .006 / 60; // breakdowns per machine-minute
  const lunch = m => !M.shift && m >= 360 && m < 390;
  if (!feedCap) log(0, on('CR-01') ? 'The conveyor is off, so the crusher cannot run.' : 'The crusher is off: ore can only go to the ROM stockpile.', 'bad', on('CR-01') ? 'PL-01' : 'CR-01');
  let acc = { moved: 0, ore: 0, q: 0, fuel: 0, cost: 0 };
  for (let m = 0; m < SHIFT.mins; m++) {
    // water
    sump = Math.max(0, sump + (site.rain * 120 - pumps) / 60); // 12 ha × rain mm/h = 120 m³/h per mm
    const fl = sump > 900; if (fl !== faces.F3.flooded) { faces.F3.flooded = fl; log(m, fl ? 'South sump 200 flooded: the pumps cannot keep up with the rain. EX at that face stops.' : 'South sump 200 pumped dry again.', fl ? 'bad' : 'ok', 'WP-01'); }
    // breakdowns
    [...sh, ...trucks, ...drills].forEach(x => { if (x.down > 0) { x.down--; return; } if (R() < hz) { x.down = 60 + Math.floor(R() * 90); log(m, `${x.id} broke down, about ${Math.round(x.down / 10) * 10} min to repair.`, 'bad', x.id); } });
    // drilling
    drills.forEach(d => { if (d.down > 0 || lunch(m)) return; d.prog += pen / 60; d.m += pen / 60; d.wear += wearH / 60; if (d.prog >= dr.depth + pen * .1) { d.prog = 0; d.holes++; d.f.holes++; } if (d.wear >= 100) { d.wear = 0; d.bits++; d.down = M.maint ? 15 : 40; bitsCost += PRICE.bit * .02; } });
    // blast at 12:00
    if (m === 360) {
      const holes = Object.values(faces).reduce((t, f) => t + f.holes, 0), Q = P.blast.pf * tPerHole, ppv = 1140 * Math.pow(450 / Math.sqrt(Q), -1.6);
      let q2 = Q, deck = false; if (ppv > site.ppv && M.blastcalc) { q2 = Q / 2; deck = true; }
      const ppv2 = 1140 * Math.pow(450 / Math.sqrt(q2), -1.6);
      Object.values(faces).forEach(f => { f.inv += f.holes * tPerHole; f.holes = 0; });
      explosive += holes * Q;
      if (!holes) log(m, 'No holes ready, so nothing was blasted at 12:00.', 'warn', 'BL-A');
      else if (ppv2 > site.ppv) { alerts++; log(m, `Blast of ${holes} holes: ${ppv2.toFixed(1)} mm/s at the village, over the ${site.ppv} mm/s limit.`, 'bad', 'BL-A'); }
      else log(m, `Blast of ${holes} holes added ${Math.round(holes * tPerHole).toLocaleString('en')} t. Vibration ${ppv2.toFixed(1)} mm/s${deck ? ', decked to stay under the limit' : ''}.`, 'ok', 'BL-A');
    }
    if (m === 360 && !M.shift) log(m, 'Lunch stop: every machine parked until 12:30.', 'warn', 'OP-D');
    // excavators load
    sh.forEach(s => {
      if (s.busy > 0) { s.busy--; s.work++; return; }
      if (s.down > 0 || lunch(m) || (s.f.low && s.f.flooded)) return;
      if (s.f.inv <= 0) { if (!s.empty) { s.empty = true; log(m, `${s.id} ran out of blasted rock at ${s.f.n}.`, 'warn', s.id); } s.idle++; return; }
      const t = s.q.shift(); if (!t) { s.idle++; return; }
      const load = Math.min(tr.payload, s.f.inv); s.f.inv -= load; t.load = load; t.ore = R() < s.f.ore; t.grade = s.f.grade; t.st = 'loading'; t.t = loadT; s.busy = Math.ceil(loadT); s.t += load;
    });
    // trucks
    trucks.forEach(t => {
      if (t.down > 0) return;
      if (lunch(m)) return;
      if (t.st === 'q' || t.st === 'qd') { t.q++; acc.q++; t.fuel += 40 / 60; if (t.st === 'qd' && bin + t.load <= 400) { t.st = 'dump'; t.t = 1.2; } return; }
      if (t.st === 'loading') { t.fuel += 40 / 60; t.t--; if (t.t <= 0) {
        if (!t.ore) { t.dest = 'wd'; t.t = travel(t.s.f.wd, 1); }
        else { const waiting = trucks.filter(x => x.st === 'qd').length; t.dest = !feedCap || (M.dispatch && waiting >= 2) ? 'rom' : 'cr'; t.t = travel(t.s.f[t.dest], 1); }
        t.st = 'haul'; } return; }
      t.busy++;
      if (t.st === 'haul') { t.fuel += 180 / 60; if (--t.t <= 0) { if (t.dest === 'cr' && bin + t.load > 400) t.st = 'qd'; else { t.st = 'dump'; t.t = 1.2; } } return; }
      if (t.st === 'dump') { t.fuel += 60 / 60; if ((t.t -= 1) <= 0) {
        if (t.dest === 'cr') { bin += t.load; gradeSum += t.load * t.grade; } else if (t.dest === 'rom') rom += t.load; else waste += t.load;
        t.moved += t.load; t.trips++; acc.moved += t.load; if (t.ore) acc.ore += t.load;
        let s = t.s; if (M.route && sh.length) s = sh.filter(x => !(x.f.low && x.f.flooded) && x.f.inv > 0).sort((a, b) => (a.q.length * loadT + a.busy + travel(a.f[t.dest], 0)) - (b.q.length * loadT + b.busy + travel(b.f[t.dest], 0)))[0] || s;
        t.s = s; t.st = 'empty'; t.t = s ? travel(s.f[t.dest], 0) : 999; t.load = 0; } return; }
      if (t.st === 'empty') { t.fuel += 110 / 60; if (--t.t <= 0 && t.s) { t.st = 'q'; t.s.q.push(t); } }
    });
    // crusher and plant
    const feed = Math.min(bin, feedCap / 60); bin -= feed; crushed += feed; cu += feed * (gradeSum / Math.max(1, crushed + bin)) / 100 * P.plant.rec / 100; acc.oreC = (acc.oreC || 0) + feed;
    if (crCap) { if (feed > 0) { kwh += feed * 1.2 + 300 / 60; emptyMin = 0; } else { emptyMin++; kwh += (M.energy && emptyMin > 5 ? 60 : 300) / 60; } }
    kwh += on('PL-01') ? 900 / 60 : 0;
    if (m % 30 === 29) { const fuel = trucks.reduce((a, t) => a + t.fuel, 0); S.push({ m: m + 1, moved: acc.moved, crushed: Math.round(crushed), feed: acc.oreC * 2 || 0, q: acc.q / Math.max(1, trucks.length) , fuel }); acc.q = 0; acc.oreC = 0; }
  }
  // totals and cost
  const fuelT = trucks.reduce((a, t) => a + t.fuel, 0), fuelX = sh.reduce((a, s) => a + s.work * 160 / 60 + (SHIFT.mins - s.work) * 40 / 60, 0) + drills.reduce((a, d) => a + (SHIFT.mins - d.down) * 90 / 60, 0);
  const fuel = fuelT + fuelX, people = P.crew.ops + 6 + (M.shift ? 3 : 0);
  const moved = rom + waste + crushed + bin, cost = { fuel: fuel * PRICE.fuel, power: kwh * PRICE.power, labour: people * 12 * PRICE.labour, explosive: explosive * PRICE.explosive, bits: drills.reduce((a, d) => a + d.bits, 0) * PRICE.bit * .04 };
  const total = Object.values(cost).reduce((a, b) => a + b, 0);
  const tq = trucks.reduce((a, t) => a + t.q, 0), trips = trucks.reduce((a, t) => a + t.trips, 0);
  // findings
  const F = [];
  const crQ = tq / Math.max(1, trips);
  if (crQ > 6) F.push({ k: 'bad', id: 'CR-01', t: `Trucks wait ${crQ.toFixed(0)} min per trip on average. ${sh.reduce((a, s) => a + s.idle, 0) > 600 ? 'Excavators also stand idle: the trucks are stuck elsewhere.' : 'Too many trucks for the excavators and crusher.'}` });
  const shIdle = sh.map(s => [s, s.idle / SHIFT.mins]).filter(x => x[1] > .3);
  shIdle.forEach(([s, r]) => F.push({ k: 'warn', id: s.id, t: `${s.id} idle ${Math.round(r * 100)}% of the shift${s.empty ? ': it ran out of blasted rock' : ': waiting for trucks'}.` }));
  if (!M.dispatch && trucks.some(t => t.q > 60) && feedCap < 3000) F.push({ k: 'warn', id: 'CR-01', t: 'The crusher is the bottleneck. Switch on Crusher dispatch or raise its capacity.' });
  if (alerts) F.push({ k: 'bad', id: 'BL-A', t: 'Blast vibration went over the village limit. Switch on the Blast pattern calculator or lower the powder factor.' });
  if (parked.length) F.push({ k: 'warn', id: 'OP-D', t: `${parked.length} machines had no operator. Add operators or switch on autonomous haulage.` });
  if (faces.F3.flooded || L.some(l => /flooded/.test(l.t))) F.push({ k: 'bad', id: 'WP-01', t: 'South sump 200 flooded. Turn on the standby pump WP-03 or raise pump flow.' });
  if (!F.length) F.push({ k: 'ok', id: '', t: 'No bottleneck stands out. The fleet is balanced for this shift.' });
  const per = {};
  trucks.forEach(t => per[t.id] = { util: t.busy / SHIFT.mins, t: t.moved, trips: t.trips, q: t.q, fuel: t.fuel });
  sh.forEach(s => per[s.id] = { util: s.work / SHIFT.mins, t: s.t, idle: s.idle, face: s.f.n });
  drills.forEach(d => per[d.id] = { util: 1 - d.down / SHIFT.mins, m: d.m, holes: d.holes, bits: d.bits });
  return { S, L: L.sort((a, b) => a.m - b.m), F, per, parked, k: {
    moved, ore: crushed + bin + rom, crushed, rom, waste, cu, kwh, fuel, cost, total, cpt: total / Math.max(1, moved), fpt: fuel / Math.max(1, moved),
    tu: trucks.reduce((a, t) => a + t.busy, 0) / Math.max(1, trucks.length * SHIFT.mins), qpt: crQ, alerts, metres: drills.reduce((a, d) => a + d.m, 0), trucks: trucks.length, ex: sh.length, drills: drills.length, feedAvg: crushed / 12 } };
}
