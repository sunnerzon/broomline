/**
 * One point now, or last stone again? The end before the last, red one up with the hammer and one
 * stone to throw. Gold sits on the tee: tap it and stay for a point, and gold has the hammer in the
 * final end; hit it hard so that both roll out, and a blank end leaves the hammer with red.
 * The final end is then really played, by the ordinary rules and gold's ordinary skip.
 */
export const ONE_OR_THE_HAMMER = {
  id: 'one-or-the-hammer',
  name: 'One or the Hammer',
  hint: 'Score now, or blank and keep last stone.',
  routes: [[
    { name: 'Take one • 3:1', note: 'Tap gold away and stay. Gold gets the hammer.' },
    { name: 'Blank • stay 2:1', note: 'Hit hard, both roll out. You keep the hammer.' },
  ]],
  goal: 'Win the match',
  task: 'Win the match, however you got there.',
  stones: [
    { id: 'yellow-shot', team: 'yellow', x: -0.08, y: 0.01 },
    { id: 'yellow-guard', team: 'yellow', x: -2.43, y: -0.62 },
    { id: 'red-guard', team: 'red', x: -3.65, y: -0.65 },
  ],
  situation: {
    end: 3,
    score: { red: 2, yellow: 1 },
    lineScore: [
      { end: 1, hammer: 'yellow', team: 'yellow', points: 1 },
      { end: 2, hammer: 'red', team: 'red', points: 2 },
    ],
  },
  history: [],
  playsOn: true,
  isSolved: (match) => match.winner === 'red',
};
