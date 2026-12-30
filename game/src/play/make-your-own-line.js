/**
 * The two-stone challenge: red throws, gold really answers, red throws the last stone.
 * It is an ordinary match joined three stones from the end, so nothing is staged: the lane is
 * whatever red's own sweepers polished on the first stone, a little of it lost after each stone,
 * and gold's reply is planned and thrown by the same skip as in a full match.
 */
export const MAKE_YOUR_OWN_LINE = {
  id: 'make-your-own-line',
  name: 'Make Your Own Line',
  hint: 'Two stones: sweep a lane, then use it.',
  routes: [[
    { name: 'Upper lane • CW', note: 'Swings clear of gold’s shot stone. Sweep long.' },
    { name: 'Lower lane • CCW', note: 'Shorter curl, but gold’s shot stone is near.' },
  ], [
    { name: 'Use your lane', note: 'Same turn, softer. It runs on.' },
    { name: 'Change sides', note: 'Other turn on fresh ice. More curl.' },
  ]],
  goal: 'Score +1',
  task: 'Score 1 or more with your two stones.',
  toCome: 3,
  removed: ['red-corner', 'yellow-wing-guard'],
  moved: {},
  history: [],
  isSolved: (match) => match.result.team === 'red' && match.result.points >= 1,
};
