import { STEP, StoneWorld, createStone } from '../core/stone-physics.js';
import { StonePaths } from './stone-paths.js';

const IN_VIEW_FROM = -7.4;   // metres: what happens before that is run through at once
const PACE = [3.2, 2.4, 2.4]; // sheet seconds per real second, for each throw
const SLOWED = { stepsBefore: 15, pace: 0.5, seconds: 2 }; // round the answer's first contact
const REST_BETWEEN = 0.9;    // real seconds

const copyOf = (stone) => Object.assign(createStone(stone.id, stone.team, stone.x, stone.y), { angle: stone.angle });

/** All that is needed to play a finished throw again exactly: its stones, ice, shot and every step of sweeping. */
export function keepThrow(match, slidingTeam) {
  const { before, ice, shot, swept } = match.lastThrow;
  return { id: match.lastThrownId, team: slidingTeam, before: before.map(copyOf), ice: ice.copy(), shot, swept: [...swept] };
}

/**
 * The stones of a finished challenge, played again one after the other by the same physics from the
 * record of each. Nothing is decided here: the same shots on the same ice end where they ended.
 */
export class ThreeThrows {
  constructor(kept) {
    this.kept = kept;
    this.finishedRuns = [];
    this.contactsNow = [];
    this.start(0);
  }

  start(index) {
    const { id, team, before, ice, shot, swept } = this.kept[index];
    this.index = index;
    this.team = team;
    this.swept = swept;
    this.steps = 0;
    this.earlierIce = ice;
    this.world = new StoneWorld(before.map(copyOf), ice.copy());
    this.stone = createStone(id, team, 0, 0);
    this.world.deliver(this.stone, shot);
    this.paths = new StonePaths();
    this.owed = 0;
    this.slowLeft = SLOWED.seconds;
    this.waiting = REST_BETWEEN;
    this.contactStep = this.isLast ? this.firstContact() : Infinity;
    while (this.stone.moving && this.stone.x < IN_VIEW_FROM) this.step();
  }

  get isLast() { return this.index === this.kept.length - 1; }
  get isOver() { return this.isLast && !this.world.isMoving; }
  get sweeping() { return this.world.isMoving && Boolean(this.swept[this.steps]); }
  /** Whether the last stone has met another, or has come to rest without. */
  get isAnswered() { return this.isLast && (this.paths.contacts.length > 0 || !this.world.isMoving); }

  /** The first moments after the answer, still slowed. */
  get isLingering() { return this.isLast && this.slowLeft > 0; }

  step() {
    this.world.step(this.swept[this.steps++] ?? false);
    this.paths.note(this.world.stones, this.stone, this.world.contacts);
    this.contactsNow.push(...this.world.contacts.map((contact) => ({ ...contact })));
  }

  /** Plays on by real time and returns the contacts that happened. */
  update(dt) {
    this.contactsNow = [];
    if (!this.world.isMoving) {
      if (!this.isLast && (this.waiting -= dt) <= 0) {
        this.finishedRuns.push({ team: this.team, points: this.paths.of(this.stone.id), struck: this.paths.struck });
        this.start(this.index + 1);
      }
      return this.contactsNow;
    }
    let pace = PACE[Math.min(this.index, PACE.length - 1)];
    if (this.isLast && this.slowLeft > 0 && this.steps >= this.contactStep - SLOWED.stepsBefore) {
      pace = SLOWED.pace;
      this.slowLeft -= dt;
    }
    this.owed += dt * pace;
    while (this.owed >= STEP && this.world.isMoving) {
      this.owed -= STEP;
      this.step();
    }
    return this.contactsNow;
  }

  /** The step at which the last stone will first meet another, found by running its throw ahead on a copy. */
  firstContact() {
    const { before, ice, shot, swept, id, team } = this.kept[this.index];
    const world = new StoneWorld(before.map(copyOf), ice.copy());
    world.deliver(createStone(id, team, 0, 0), shot);
    for (let i = 0; world.isMoving; i++) {
      world.step(swept[i] ?? false);
      if (world.contacts.length) return i;
    }
    return Infinity;
  }
}
