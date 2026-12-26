# PitFlow

Clickable demo of an agent-based simulator for one 12-hour day shift at an open-pit copper mine, in the Time Blocking style: dark and light, teal outline buttons, Libre Franklin.

**Demo data.** Sela Ridge Mining, Bukit Sela pit, its people, machines and every number are fictional. The simulation is a simplified model, not a mine plan.

Introduction: https://yonaa.github.io/pit-flow/

Demo: https://yonaa.github.io/pit-flow/demo/

## Pages

| Page | What it shows |
| --- | --- |
| Flow | Canvas (default on desktop, fills the window): cards on a dotted grid, draggable, joined by dotted connectors; drag a model dot onto a machine to connect it (switches it on), tap a line to disconnect; Agents panel lists every unit. List view stacks the same cards. Inputs (site conditions, drill rigs, blasting, excavators, haul trucks, operators, pumps, crusher, conveyor and plant), six switchable process models with their rule written out, and the outputs: ore crushed, copper, material moved, cost per tonne and what held the shift back. Any change re-runs the shift at once. |
| Results | Two scenarios side by side: KPIs with deltas, a half-hourly chart, findings, the shift log, cost breakdown and every machine's utilisation. |
| Fleet | All 32 units with status, operator, engine hours and next service; each opens a detail with its status log and simulated results. |

## Challenge mode (optional)

Off by default. Switch it on or off in the "..." menu, and leave from the panel at any time. Five missions, from very easy (one switch) to hard, each with a goal, a limit on changes and two hints. Only your own tries are shown: no points, no ranking, no timer. A mission works on its own two scenarios; leaving removes them and restores what was open before. Missions live in `src/challenge.js`, and `smoke.js` checks that each one can be won and is not won at the start.

## Data library and model (`src/data.js`)

Seeded and deterministic. Four faces with ore share, blasted inventory, ramp distance and grade. Minute-by-minute model: drill penetration from RPM, feed, rock hardness and bit; bit wear and changes; a 12:00 blast with vibration from the scaled-distance formula; excavator passes per truck; truck speed on ramps from engine power, payload, grade and rolling resistance; queues at excavators and the crusher bin; crusher, conveyor and plant capacity; sump inflow from rain against pump flow; operator staffing; random breakdowns; diesel, power, labour, explosive and bit cost. Locked baseline plus three seeded scenarios.

## Build and test

```sh
./build.sh        # src/* -> demo/index.html (single file)
node smoke.js     # jsdom smoke test
```

claude.ai artifact: https://claude.ai/artifact/3EuNZUyndLfW73fXgCacua (slug 122338b7-a4b3-4e20-b4ef-009f0bc90e8d). Republish demo/index.html there after every push.

## Spacing

Comfort or Compact, in the same menu as the theme. Compact is the default with a mouse on a wide window; touch screens start on Comfort and phones always use it. Test: `node smoke-density.js`.

## Credit

Setting sliders: idea from React Bits (https://reactbits.dev), WakeSlider by David Haz, MIT + Commons Clause, rewritten in plain JavaScript.
