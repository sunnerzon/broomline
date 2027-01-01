import { recordRun } from './same-throw.js';

/** The one throw both routes share, in Double for the Win: what differs is only how the player sweeps it. */
export const CALLED_THROW = { weight: 0.74, broomY: 0, turn: 1 };

export const CALLED_SWEEP = 200;     // steps, two seconds of the stone's own time: what the hints ask for
export const LEAST_CALLED_SWEEP = 100; // less than this is no route of the player's own making
const LEAST_POINTS = 2;
const PRACTICE_RATE = 1 / 3;         // of the clock near the gate; the physics steps stay the same
const PRACTICE_BEFORE = 3;           // metres before the gate
const PRACTICE_AFTER = 4.5;

/**
 * Two ways to the same count. `gate` is where the brooms should go down, found by throwing on the
 * real physics; it is only advice. What counts is the stone the thrown one really met first.
 */
export const ROUTES = {
  direct: {
    id: 'direct',
    name: 'Direct',
    contact: 'Hit gold first',
    told: 'Gold first',
    first: 'yellow',
    skill: 'Sweep early to hold the line past your own red.',
    risk: 'Wide window. Sweep too long and you hit the guard.',
    gate: { from: -25.6, to: -24.4 },
    isMade: ([first]) => first === 'yellow-shot',
  },
  wick: {
    id: 'wick',
    name: 'Wick',
    contact: 'Brush your red, then gold',
    told: 'Red, then gold',
    first: 'red',
    skill: 'Let it curl, then sweep late to carry through.',
    risk: 'Narrow window. Unswept it scores only 1.',
    gate: { from: -4.85, to: -4.05 },
    isMade: ([first, second]) => first === 'red-corner' && second === 'yellow-shot',
  },
};

const READY_BEFORE = 1.5; // metres

/** Where a place on the sheet lies for a route's suggested band: 'before', 'ready' just ahead of it, 'inside' or 'past'. */
export function placeAtGate(route, x) {
  const { from, to } = ROUTES[route].gate;
  if (x > to) return 'past';
  if (x >= from) return 'inside';
  return x >= from - READY_BEFORE ? 'ready' : 'before';
}

/** How a called throw came out, from what it really met, how long it was really swept and the real count. */
export function judgeCall({ route, slow }, { met, sweep, result }) {
  const contact = ROUTES[route].isMade(met);
  const swept = sweep.steps >= LEAST_CALLED_SWEEP;
  const counted = result.team === 'red' && result.points >= LEAST_POINTS;
  const made = contact && swept && counted;
  return { route, slow, contact, swept, counted, made, mastered: made && !slow };
}

/** The routes the player has made with their own sweeping since the game was opened, and every try. */
export class CallBook {
  constructor() {
    this.tries = Object.fromEntries(Object.keys(ROUTES).map((id) => [id, { thrown: 0, made: 0, practised: 0 }]));
    this.runs = {};
  }

  record(call, match, paths) {
    const run = recordRun(match, paths);
    const outcome = { ...judgeCall(call, run), run };
    const tries = this.tries[call.route];
    if (call.slow) {
      if (outcome.made) tries.practised++;
    } else {
      tries.thrown++;
      if (outcome.made) tries.made++;
    }
    if (outcome.mastered) this.runs[call.route] = run;
    return outcome;
  }

  isMastered(route) {
    return Boolean(this.runs[route]);
  }

  get count() {
    return Object.keys(this.runs).length;
  }

  /** The player's own two throws, once both routes have been made. */
  get bothRuns() {
    const { direct, wick } = this.runs;
    return direct && wick ? { direct, wick } : null;
  }
}

/** How fast the clock runs for a called stone: slower near the gate in practice, else as ever. */
export function clockRate({ route, slow }, stone, touched) {
  if (!slow || touched || !stone) return 1;
  const { gate } = ROUTES[route];
  return stone.x > gate.from - PRACTICE_BEFORE && stone.x < gate.to + PRACTICE_AFTER ? PRACTICE_RATE : 1;
}
