import { SIDE_LINE } from '../core/sheet.js';
import { angleToBroom, tracePath, weightForSpeed, weightForStop, weightToSpeed } from '../core/shot-solver.js';

const AIM_GUIDE_ENDS = -2.7; // the guide clears the guards; the last metres are the thrower's to judge

const WEIGHT_CALLS = [
  { upTo: weightForStop(-6.2), name: 'Hogged' },
  { upTo: weightForStop(-1.9), name: 'Guard' },
  { upTo: weightForStop(-0.65), name: 'Front rings' },
  { upTo: weightForStop(0.4), name: 'Tee line' },
  { upTo: weightForStop(1.9), name: 'Back rings' },
  { upTo: weightForSpeed(2.55), name: 'Hack weight' },
  { upTo: weightForSpeed(3.1), name: 'Take-out' },
  { upTo: Infinity, name: 'Peel' },
];

export const callForWeight = (weight) => WEIGHT_CALLS.find((call) => weight <= call.upTo).name;

/** What the thrower sets before letting go: broom, weight and turn. */
export class Delivery {
  constructor() {
    this.reset();
  }

  reset() {
    this.broomY = 0;
    this.weight = weightForStop(-1);
    this.turn = 1; // 1 curls to the right of the thrower, -1 to the left
    this.pulling = false;
    this.locked = false;
    this.guide = null;
  }

  /** Sets a given throw that cannot be changed until the next stone. */
  lock({ weight, broomY, turn }) {
    Object.assign(this, { weight, broomY, turn, locked: true, guide: null });
  }

  aimAt(broomY) {
    if (this.locked) return;
    this.broomY = Math.max(-SIDE_LINE + 0.1, Math.min(SIDE_LINE - 0.1, broomY));
    this.guide = null;
  }

  setWeight(weight) {
    if (this.locked) return;
    this.weight = Math.max(0, Math.min(1, weight));
    this.guide = null;
  }

  flipTurn() {
    if (this.locked) return;
    this.turn = -this.turn;
    this.guide = null;
  }

  /** The shot as called, before the hand adds its own small error. */
  get shot() {
    return { speed: weightToSpeed(this.weight), aimAngle: angleToBroom(this.broomY), turn: this.turn };
  }

  aimGuide(ice) {
    this.guide ??= tracePath(ice, this.shot, { every: 25, stopAtX: AIM_GUIDE_ENDS });
    return this.guide;
  }
}

/** Nobody releases perfectly: a small error in weight and line that sweeping can answer. */
export function withHandError(shot, random, { weight, line }) {
  return {
    ...shot,
    speed: shot.speed * (1 + random.spread() * weight),
    aimAngle: shot.aimAngle + random.spread() * line,
  };
}
