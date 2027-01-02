const ON_THE_LANE = 5; // metres of red's older polish under gold's stone: it came down the lane, not across it

/** How far gold's last stone really ran on polish that was there before it, in metres. */
export const goldOnTheLane = (match) => match.throws.filter(({ team }) => team === 'yellow').at(-1)?.polishedMetres ?? 0;

const goldRoad = (match) => {
  const metres = goldOnTheLane(match);
  return metres >= ON_THE_LANE ? `Gold ran ${metres.toFixed(1)} m on your lane.` : 'Gold stayed off your lane.';
};

/**
 * Two stones with a rival between them who may use what red leaves on the ice. Only the stones are set.
 * Swept long, the first throw rests on the button and leaves a polished lane; gold's ordinary skip then
 * plans on that very ice, and nothing here tells it what to play. Whether it took the lane is measured
 * under its stone. The same board with the polish wiped off gets another plan, see tests/lane-trap.test.mjs.
 */
export const LANE_TRAP = {
  id: 'lane-trap',
  name: 'Lane Trap',
  hint: 'Sweep a lane. Gold may take it. Answer.',
  routes: [[
    { name: 'Sweep to the button • CW', note: 'Light, through the gap. Sweep long: a lane stays.' },
    { name: 'Draw without sweeping', note: 'More weight, no lane. May score, sets no trap.' },
  ], [
    { name: 'Back down the lane • CW', note: 'Hit weight on your own polish, onto gold.' },
    { name: 'The other side • CCW', note: 'Fresh ice, more curl. Leave the lane to gold.' },
  ]],
  goal: 'Trap +1',
  task: 'Gold runs 5 m or more on your lane, and you still score 1 or more.',
  aims: [
    () => ['Stone 1 of 2 • Set the lane', 'Swept ice stays polished, for gold as well.'],
    (match) => ['Stone 2 of 2 • Answer', `${goldRoad(match)} Lie closer than gold.`],
  ],
  report: goldRoad,
  stones: [
    { id: 'red-guard', team: 'red', x: -4.46, y: 0.01 },
    { id: 'red-front', team: 'red', x: -2.09, y: -0.73 },
    { id: 'yellow-front', team: 'yellow', x: -0.51, y: -0.56 },
    { id: 'yellow-wide', team: 'yellow', x: -0.23, y: -1.68 },
    { id: 'yellow-shot', team: 'yellow', x: 0.23, y: -0.43 },
  ],
  toCome: 3,
  history: [],
  isSolved: (match) => match.result.team === 'red' && goldOnTheLane(match) >= ON_THE_LANE,
};
