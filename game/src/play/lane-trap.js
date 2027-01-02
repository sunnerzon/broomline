const ON_THE_LANE = 5; // metres of red's older polish under gold's stone: it came down the lane, not across it

/** How far gold's last stone really ran on polish that was there before it, in metres. */
export const goldOnTheLane = (match) => match.throws.filter(({ team }) => team === 'yellow').at(-1)?.polishedMetres ?? 0;

const redPoints = ({ result }) => (result?.team === 'red' ? result.points : 0);

/** The two halves of the goal as they stand in a finished end, each with what was measured. */
function conditions(match) {
  const metres = goldOnTheLane(match);
  const points = redPoints(match);
  return [
    { met: metres >= ON_THE_LANE, text: `Gold used ${metres.toFixed(1)} m of your lane`, need: `needs ${ON_THE_LANE} m` },
    { met: points >= 1, text: points ? `Red scored ${points}` : match.result.team ? `Gold scored ${match.result.points}` : 'Nobody scored', need: 'needs Red 1 or more' },
  ];
}

const goldRoad = (match) => {
  const metres = goldOnTheLane(match);
  return metres >= ON_THE_LANE ? `Gold used ${metres.toFixed(1)} m of your lane. Now score ≥1.`
    : `Gold used only ${metres.toFixed(1)} m of your lane: no trap.`;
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
  hint: 'Gold uses 5 m or more of your lane + Red scores 1 or more.',
  routes: [[
    { name: 'Sweep to the button • CW', note: 'Light, through the gap. Sweep long: a lane stays.' },
    { name: 'Draw without sweeping', note: 'More weight, no lane. May score, sets no trap.' },
  ], [
    { name: 'Back down the lane • CW', note: 'Hit weight on your own polish, onto gold.' },
    { name: 'The other side • CCW', note: 'Fresh ice, more curl. Leave the lane to gold.' },
  ]],
  goal: 'Gold 5 m on lane, Red +1',
  task: 'Gold uses 5 m or more of your lane, and Red scores 1 or more.',
  aims: [
    () => ['Stone 1 of 2 • Sweep a lane', 'Goal: Gold uses ≥5 m of it + Red scores ≥1.'],
    (match) => ['Stone 2 of 2 • Answer', goldRoad(match)],
  ],
  conditions,
  retold: (match) => goldOnTheLane(match) >= ON_THE_LANE, // worth playing again in order: there was a trap
  stones: [
    { id: 'red-guard', team: 'red', x: -4.46, y: 0.01 },
    { id: 'red-front', team: 'red', x: -2.09, y: -0.73 },
    { id: 'yellow-front', team: 'yellow', x: -0.51, y: -0.56 },
    { id: 'yellow-wide', team: 'yellow', x: -0.23, y: -1.68 },
    { id: 'yellow-shot', team: 'yellow', x: 0.23, y: -0.43 },
  ],
  toCome: 3,
  history: [],
  isSolved: (match) => conditions(match).every(({ met }) => met),
};
