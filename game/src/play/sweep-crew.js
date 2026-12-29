import { RELEASE_LINE } from '../core/sheet.js';
import { STEP } from '../core/stone-physics.js';

const FULL_EFFORT_SECONDS = 13; // of sliding time, a little under half a draw
const RECOVERY_SECONDS = 70;

/** Two sweepers with one tank of energy per stone: when to spend it is the decision. */
export class SweepCrew {
  constructor() {
    this.rest();
  }

  rest() {
    this.energy = 1;
    this.spent = false; // once empty the brooms stay up until the next stone
    this.working = false;
    this.sweptMetres = 0;
  }

  /** Decides whether this physics step is swept, and pays for it. */
  work(requested, stone) {
    const possible = stone?.moving && stone.inPlay && stone.x >= RELEASE_LINE;
    this.working = Boolean(requested && possible && !this.spent);
    if (this.working) {
      this.energy = Math.max(0, this.energy - STEP / FULL_EFFORT_SECONDS);
      this.spent = this.energy === 0;
      this.sweptMetres += Math.hypot(stone.vx, stone.vy) * STEP;
    } else if (!this.spent) {
      this.energy = Math.min(1, this.energy + STEP / RECOVERY_SECONDS);
    }
    return this.working;
  }
}
