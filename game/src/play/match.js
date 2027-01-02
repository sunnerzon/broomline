import { otherTeam } from '../core/sheet.js';
import { STEP, StoneWorld, createStone } from '../core/stone-physics.js';
import { guardZoneViolated, nextHammer, protectedGuards, scoreEnd } from '../core/curling-rules.js';
import { createLastStoneLayout, LAST_STONE_SCORE } from './last-stone.js';
import { SweepCrew } from './sweep-crew.js';

export const FORMATS = {
  quick: { ends: 4, stonesPerTeam: 4, guardZoneStones: 3 },
  club: { ends: 8, stonesPerTeam: 8, guardZoneStones: 5 },
};

const POLISH_THAT_TELLS = 0.2; // below this a stone hardly notices

/** One curling match: whose stone it is, what the end is worth and who holds the hammer. */
export class Match {
  constructor({ format = 'quick', hammer = 'red' } = {}) {
    Object.assign(this, FORMATS[format]);
    this.format = format;
    this.score = { red: 0, yellow: 0 };
    this.lineScore = [];
    this.end = 1;
    this.world = new StoneWorld();
    this.crew = new SweepCrew();
    this.startEnd(hammer);
  }

  /**
   * The last end with red one down and holding the hammer: the opening problem and the challenges.
   * `toCome` counts the stones still to throw: 1 is red's last, 3 is red, gold, red.
   * `situation` puts another end, score and line score in place of the final end at 1:2.
   */
  static lastStone({ stones = createLastStoneLayout(), ice = null, toCome = 1, situation = {} } = {}) {
    const match = new Match({ format: 'quick', hammer: 'red' });
    const { end = match.ends, score = LAST_STONE_SCORE, lineScore } = situation;
    match.end = end;
    match.score = { ...score };
    match.lineScore = lineScore?.map((entry) => ({ ...entry })) ?? [
      { end: 1, hammer: 'red', team: 'red', points: 1 },
      { end: 2, hammer: 'yellow', team: 'yellow', points: 2 },
      { end: 3, hammer: 'red', team: null, points: 0 },
    ];
    match.world.stones = stones;
    if (ice) match.world.ice = ice;
    match.delivered = match.stonesInEnd - toCome;
    return match;
  }

  startEnd(hammer) {
    this.hammer = hammer;
    this.delivered = 0;
    this.result = null;
    this.throws = []; // whose stone each was and how far it ran on older polish, for the record only
    this.phase = 'ready';
    this.world.stones = [];
    this.world.delivered = null;
    this.world.ice.dress();
  }

  /** The side without the hammer leads; sides alternate, so the hammer throws last. */
  get throwing() {
    return this.delivered % 2 === 0 ? otherTeam(this.hammer) : this.hammer;
  }

  get stonesInEnd() {
    return this.stonesPerTeam * 2;
  }

  get isExtraEnd() {
    return this.end > this.ends;
  }

  /** The very last stone of a match: the final end or an extra one, nothing left to come. */
  get isFinalStone() {
    return this.end >= this.ends && this.delivered === this.stonesInEnd - 1;
  }

  get guardZoneOpen() {
    return this.delivered < this.guardZoneStones;
  }

  /** Stones still in the rack; a running stone has left it. */
  stonesLeft(team) {
    const running = this.phase === 'sliding' ? 1 : 0;
    const left = this.stonesInEnd - this.delivered - running;
    const throwsNext = running ? otherTeam(this.throwing) : this.throwing;
    return team === throwsNext ? Math.ceil(left / 2) : Math.floor(left / 2);
  }

  deliver(shot) {
    if (this.phase !== 'ready') throw new Error(`cannot deliver while ${this.phase}`);
    const team = this.throwing;
    this.before = this.world.stones.filter((s) => s.inPlay).map((s) => ({ ...s }));
    this.protected = this.guardZoneOpen ? protectedGuards(this.world.stones, team) : [];
    const stone = createStone(`${team}-e${this.end}-${this.delivered + 1}`, team, 0, 0);
    this.lastThrownId = stone.id;
    this.lastThrow = { shot, before: this.before, swept: [], sweep: { steps: 0, from: null, to: null }, ice: this.world.ice.copy(), polishedMetres: 0 };
    this.world.deliver(stone, shot);
    this.crew.rest();
    this.phase = 'sliding';
    return stone;
  }

  /** Advances one physics step. Returns what happened once every stone is at rest, else null. */
  step(sweepRequested) {
    if (this.phase !== 'sliding') return null;
    const { delivered } = this.world;
    const swept = this.crew.work(sweepRequested, delivered);
    this.recordThrow(swept);
    this.world.step(swept);
    if (swept) this.lastThrow.sweep.to = delivered.x;
    return this.world.isMoving ? null : this.finishDelivery();
  }

  /** Keeps what it takes to throw this stone again, how long and where it was swept, and how much older polish it ran on. */
  recordThrow(swept) {
    const { lastThrow, world: { delivered } } = this;
    lastThrow.swept.push(swept);
    if (swept) {
      lastThrow.sweep.steps++;
      lastThrow.sweep.from ??= delivered.x;
    }
    if (delivered.moving && lastThrow.ice.at(delivered.x, delivered.y) > POLISH_THAT_TELLS) {
      lastThrow.polishedMetres += Math.hypot(delivered.vx, delivered.vy) * STEP;
    }
  }

  finishDelivery() {
    this.crew.rest();
    const violated = guardZoneViolated(this.protected, this.world.stones);
    if (violated) this.world.stones = this.before; // the thrown stone comes off, the rest go back
    this.world.stones = this.world.stones.filter((s) => s.inPlay);
    for (const stone of this.world.stones) stone.touched = false;
    this.world.delivered = null;
    this.throws.push({ id: this.lastThrownId, team: this.throwing, polishedMetres: this.lastThrow.polishedMetres });
    this.world.ice.settle();
    this.delivered++;
    this.phase = 'ready';
    if (this.delivered === this.stonesInEnd) this.closeEnd();
    return { violated, result: this.result };
  }

  closeEnd() {
    this.result = scoreEnd(this.world.stones);
    if (this.result.team) this.score[this.result.team] += this.result.points;
    this.lineScore.push({ end: this.end, hammer: this.hammer, team: this.result.team, points: this.result.points });
    const decided = this.end >= this.ends && this.score.red !== this.score.yellow;
    this.phase = decided ? 'finished' : 'endScored';
  }

  /** Who holds the hammer from here on: once an end is scored, that is the next end's. */
  get hammerNext() {
    return this.phase === 'endScored' ? nextHammer(this.hammer, this.result) : this.hammer;
  }

  get winner() {
    if (this.phase !== 'finished') return null;
    return this.score.red > this.score.yellow ? 'red' : 'yellow';
  }

  nextEnd() {
    if (this.phase !== 'endScored') throw new Error(`no next end while ${this.phase}`);
    const hammer = this.hammerNext;
    this.end++;
    this.startEnd(hammer);
  }
}
