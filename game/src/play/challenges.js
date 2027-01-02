import { Match } from './match.js';
import { createLastStoneLayout } from './last-stone.js';
import { playIceHistory } from './ice-history.js';
import { MAKE_YOUR_OWN_LINE } from './make-your-own-line.js';
import { LANE_TRAP } from './lane-trap.js';
import { ONE_OR_THE_HAMMER } from './one-or-the-hammer.js';
import { createStone } from '../core/stone-physics.js';

const redScores = (result) => (result.team === 'red' ? result.points : 0);
const lastStoneCounts = (match) => match.result.counting.includes(match.lastThrownId);

/**
 * Three problems of one stone, two of two, and one that plays on into the final end. A challenge says how the sheet starts and what the
 * finished end must show; whether that happened is read from the stones at rest. Its two routes
 * are advice for the player, found by throwing on the real physics; no code checks for them.
 */
export const CHALLENGES = [
  {
    id: 'around-the-guard',
    name: 'Around the Guard',
    hint: 'Curl past the gold guard.',
    routes: [[
      { name: 'Wide curl • CW', note: 'Clear of the guards. Weight must be exact.' },
      { name: 'The gap • CCW', note: 'Between two guards. Shorter, may clip one.' },
    ]],
    goal: 'Draw +1',
    task: 'Score exactly 1, with your last stone counting.',
    moved: {},
    history: [],
    isSolved: (match) => redScores(match.result) === 1 && lastStoneCounts(match),
  },
  {
    id: 'read-the-ice',
    name: 'Read the Ice',
    hint: 'Use the path that is already polished.',
    routes: [[
      { name: 'Polished lane • CW', note: 'Runs far and straight. Go softer.' },
      { name: 'Fresh side • CCW', note: 'No help from the ice. More weight, more curl.' },
    ]],
    goal: 'Draw +1',
    task: 'Score exactly 1, with your last stone counting.',
    moved: { 'yellow-guard': { x: -3.35, y: 0.65 } },
    history: [{ weight: 0.31, broomY: -1.4, turn: 1, sweepFromX: -13 }],
    isSolved: (match) => redScores(match.result) === 1 && lastStoneCounts(match),
  },
  {
    id: 'double-for-the-win',
    name: 'Double for the Win',
    hint: 'Move the gold scoring stone.',
    routes: [[
      { name: 'Hit gold direct', note: 'Up to 3 points. Your stone may roll away.' },
      { name: 'Raise your own red', note: 'Drive it into gold. It must stay and count.' },
    ]],
    goal: 'Score +2',
    task: 'Score 2 or more and win the match.',
    advice: 'Swept early or late, the same throw can hit another stone.',
    timing: { early: -28, late: -16 }, // where the same sweeping starts when the throw is tried the other way
    moved: { 'red-corner': { x: -0.95, y: 0.74 }, 'yellow-wing-guard': { x: -2.9, y: -0.8 } },
    history: [],
    isSolved: (match) => redScores(match.result) >= 2,
  },
  MAKE_YOUR_OWN_LINE,
  ONE_OR_THE_HAMMER,
  LANE_TRAP,
];

export const findChallenge = (id) => CHALLENGES.find((challenge) => challenge.id === id);

/** The challenge as a match at its first stone, on its own stones or on the opening's, moved about. `freshIce` leaves the history out, to compare. */
export function setUpChallenge({ stones: own, moved = {}, history, removed = [], toCome = 1, situation }, { freshIce = false } = {}) {
  const layout = own?.map((s) => createStone(s.id, s.team, s.x, s.y)) ?? createLastStoneLayout();
  const stones = layout.filter((stone) => !removed.includes(stone.id));
  for (const stone of stones) Object.assign(stone, moved[stone.id]);
  return Match.lastStone({ stones, ice: freshIce ? null : playIceHistory(history), toCome, situation });
}

/** Which challenges have been solved since the game was opened. */
export class ChallengeProgress {
  #solved = new Set();

  record(challenge, match) {
    const solved = challenge.isSolved(match);
    if (solved) this.#solved.add(challenge.id);
    return solved;
  }

  isSolved(id) {
    return this.#solved.has(id);
  }

  get count() {
    return this.#solved.size;
  }

  /** The next one still open after `id`, going round; null when all are solved. */
  nextOpen(id = null) {
    const start = CHALLENGES.findIndex((challenge) => challenge.id === id) + 1;
    const order = [...CHALLENGES.slice(start), ...CHALLENGES.slice(0, start)];
    return order.find((challenge) => !this.isSolved(challenge.id)) ?? null;
  }
}
