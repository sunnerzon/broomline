import { Match } from './match.js';
import { createLastStoneLayout } from './last-stone.js';
import { playIceHistory } from './ice-history.js';

const redScores = (result) => (result.team === 'red' ? result.points : 0);
const lastStoneCounts = (match) => match.result.counting.includes(match.lastThrownId);

/**
 * Three problems of one stone each. A challenge says how the sheet starts and what the
 * finished end must show; whether that happened is read from the stones at rest.
 */
export const CHALLENGES = [
  {
    id: 'around-the-guard',
    name: 'Around the Guard',
    hint: 'Curl past the gold guard.',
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
    goal: 'Score +2',
    task: 'Score 2 or more and win the match.',
    moved: {},
    history: [],
    isSolved: (match) => redScores(match.result) >= 2,
  },
];

export const findChallenge = (id) => CHALLENGES.find((challenge) => challenge.id === id);

/** The challenge as a match at its last stone. `freshIce` leaves the history out, to compare. */
export function setUpChallenge({ moved, history }, { freshIce = false } = {}) {
  const stones = createLastStoneLayout();
  for (const stone of stones) Object.assign(stone, moved[stone.id]);
  return Match.lastStone({ stones, ice: freshIce ? null : playIceHistory(history) });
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
