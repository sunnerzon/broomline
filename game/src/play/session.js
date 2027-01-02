import { RELEASE_LINE } from '../core/sheet.js';
import { STEP } from '../core/stone-physics.js';
import { projectStop } from '../core/shot-solver.js';
import { createRandom } from '../core/random.js';
import { Delivery, withHandError } from './delivery.js';
import { CALLED_THROW, CallBook, clockRate } from './call-your-contact.js';
import { ChallengeProgress, findChallenge, setUpChallenge } from './challenges.js';
import { Match } from './match.js';
import { LEAST_SWEEP, beforeLastThrow, recordRun, sweepTime } from './same-throw.js';
import { SKILL, planShot, releaseForSweepers, rivalWantsSweep } from './skip-ai.js';
import { keepThrow } from './three-throws.js';
import { StonePaths } from './stone-paths.js';
import { sweepOutlook } from './sweep-outlook.js';

export const PLAYER = 'red';
const SLIDE_RATE = 2.4;       // sheet seconds per real second, so a 25 s draw takes about 11
const HURRY_RATE = 4;
const THINKING_BUDGET_MS = 6;
const SHORTEST_THINK = 0.8;
const PROJECTION_EVERY = 0.08;
const CHALLENGE_SEED = 11;    // gold's hand in a challenge: the same first stone meets the same reply

/**
 * Runs the opening problem, the challenges and full matches: whose turn it is, the rival's
 * thinking, the running stone and sweeping. It draws nothing; `events` tells the page.
 */
export class Session {
  constructor(events, seed) {
    this.events = events;
    this.random = createRandom(seed);
    this.delivery = new Delivery();
    this.sweepRequested = false;
    this.progress = new ChallengeProgress();
    this.calls = new CallBook();
    this.call = null;
    this.paused = null;
    this.challengeRandom = null;
    this.paths = new StonePaths();
    this.startLastStone();
  }

  startLastStone() {
    this.challenge = null;
    this.paused = null;
    this.isOpening = true;
    this.begin(Match.lastStone());
  }

  startMatch(format) {
    this.challenge = null;
    this.paused = null;
    this.isOpening = false;
    this.begin(new Match({ format, hammer: this.random.next() < 0.5 ? 'red' : 'yellow' }));
  }

  /** Sets a challenge out on the ice; a match standing between two ends waits for its return. */
  startChallenge(id) {
    if (!this.challenge && this.match.phase === 'endScored') this.paused = { match: this.match, isOpening: this.isOpening };
    this.challenge = findChallenge(id);
    this.isOpening = false;
    this.begin(setUpChallenge(this.challenge));
  }

  /**
   * Call Your Contact: the named route is called and the throw is set; the sweeping is the player's.
   * `slow` is practice, the same steps on a slower clock.
   */
  startCall(route, { slow = false } = {}) {
    this.startChallenge('double-for-the-win');
    this.call = { route, slow };
    this.callOutcome = null;
    this.delivery.lock(CALLED_THROW);
  }

  /**
   * Throws the last stone again, swept at the same moments: on the 'polished' ice it really ran on,
   * or on 'fresh' ice without any polish. Everything else is the same both times.
   */
  throwAgain(ice) {
    this.compare('ice', 'polished', ice, ice === 'polished' ? this.throwToCompare.ice : null);
  }

  /**
   * Throws the last stone again on the same ice with as many steps of sweeping, begun at the
   * challenge's 'early' or 'late' place. The way the player swept it is repeated step for step.
   */
  sweepAgain(when) {
    this.compare('timing', sweepTime(this.throwToCompare.sweep, this.challenge.timing), when, this.throwToCompare.ice);
  }

  get throwToCompare() {
    return this.comparison?.lastThrow ?? this.match.lastThrow;
  }

  compare(kind, own, way, ice) {
    this.comparison ??= { kind, own, lastThrow: this.match.lastThrow, runs: { [own]: recordRun(this.match, this.paths) } };
    this.comparison.way = way;
    this.match = beforeLastThrow(this.comparison.lastThrow, ice);
    this.release(this.comparison.lastThrow.shot);
  }

  /** The same throw as it ended both ways, once both have been played. */
  get bothRuns() {
    const { runs, kind } = this.comparison ?? {};
    const ways = kind === 'timing' ? ['early', 'late'] : ['polished', 'fresh'];
    return ways.every((way) => runs?.[way]) ? Object.fromEntries(ways.map((way) => [way, runs[way]])) : null;
  }

  /** Worth comparing on other ice only when the last stone really ran on older polish. */
  get canCompare() {
    return Boolean(this.challenge && !this.challenge.playsOn && !this.comparison && this.match.result && this.match.lastThrow.polishedMetres > 1);
  }

  /** The challenge's throws, when all were played and there is a story to tell. */
  get story() {
    const { challenge, match, kept } = this;
    return !this.comparison && match.result && challenge?.retold?.(match) && kept.length === challenge.toCome ? kept : null;
  }

  /** The other time to sweep a challenge's last stone, once it has really been swept; else null. */
  get otherTime() {
    if (!this.challenge?.timing || this.call || this.comparison || !this.match.result) return null;
    const { sweep } = this.match.lastThrow;
    if (sweep.steps < LEAST_SWEEP) return null;
    return sweepTime(sweep, this.challenge.timing) === 'early' ? 'late' : 'early';
  }

  /** The challenge while its own end is on the ice; one that plays on is then an ordinary final end. */
  get problem() {
    const { challenge, match } = this;
    return challenge?.playsOn && match.end !== challenge.situation.end ? null : challenge;
  }

  get rivalRandom() {
    return this.challengeRandom ?? this.random;
  }

  /** Back to the match that was left for the challenges, exactly as it stood. */
  resumeMatch() {
    const { match, isOpening } = this.paused;
    this.paused = null;
    this.challenge = null;
    this.call = null;
    this.comparison = null;
    this.paths.clear();
    this.isOpening = isOpening;
    this.match = match;
    this.events.matchBegan();
  }

  begin(match) {
    this.match = match;
    this.kept = []; // the throws of a challenge that can be told again
    this.call = null;
    this.comparison = null;
    this.paths.clear();
    this.challengeRandom = this.challenge ? createRandom(CHALLENGE_SEED) : null;
    this.events.matchBegan();
    this.beginTurn();
  }

  continueToNextEnd() {
    this.isOpening = false;
    this.match.nextEnd();
    this.paths.clear();
    this.events.iceDressed();
    this.beginTurn();
  }

  beginTurn() {
    this.delivery.reset();
    this.projected = null;
    this.outlook = null;
    this.plan = null;
    this.clock = 0;
    this.thinking = this.match.throwing === PLAYER ? null : planShot(this.match, this.rivalRandom);
    this.events.turnBegan(this.match.throwing);
  }

  get canAim() {
    return this.match.phase === 'ready' && this.match.throwing === PLAYER;
  }

  /** Everything the sweeping controls need to know about the running stone. */
  get sweepState() {
    const { crew, world } = this.match;
    if (!this.isSliding || this.comparison) return 'idle';
    if (this.slidingTeam !== PLAYER) return crew.working ? 'rival-sweeping' : 'rival-stone';
    if (crew.spent) return 'spent';
    if (crew.working) return 'sweeping';
    return world.delivered?.x < RELEASE_LINE ? 'waiting' : 'ready';
  }

  get isSliding() {
    return this.match.phase === 'sliding';
  }

  deliver() {
    if (!this.canAim) return;
    // Challenges and the opening go exactly where they are sent; in a match the hand is only human.
    const shot = this.isOpening || this.problem ? this.delivery.shot : withHandError(this.delivery.shot, this.random, SKILL.player);
    this.release(shot);
  }

  release(shot) {
    this.slidingTeam = this.match.throwing;
    this.match.deliver(shot);
    this.paths.clear();
    this.owedTime = 0;
    this.projectionClock = 0;
    this.rivalSweeps = false;
    this.events.stoneReleased(this.slidingTeam);
  }

  update(dt, hurry) {
    this.clock += dt;
    if (this.isSliding) this.slide(dt * SLIDE_RATE * (hurry ? HURRY_RATE : 1) * this.clockRate);
    else if (this.thinking && this.match.phase === 'ready') this.think();
  }

  get clockRate() {
    return this.call ? clockRate(this.call, this.match.world.delivered, this.paths.contacts.length > 0) : 1;
  }

  think() {
    const until = performance.now() + THINKING_BUDGET_MS;
    while (!this.plan && performance.now() < until) {
      const { done, value } = this.thinking.next();
      if (done) this.plan = value;
    }
    if (this.plan && this.clock >= SHORTEST_THINK) {
      this.events.rivalCalled(this.plan);
      this.thinking = null;
      this.release(withHandError(releaseForSweepers(this.match.world.ice, this.plan), this.rivalRandom, SKILL.rival));
    }
  }

  slide(sheetSeconds) {
    this.owedTime += sheetSeconds;
    while (this.owedTime >= STEP && this.isSliding) {
      this.owedTime -= STEP;
      this.projectionClock -= STEP;
      if (this.projectionClock <= 0) this.readStone();
      const { delivered, stones } = this.match.world; // the match clears its table as it finishes
      const outcome = this.match.step(this.wantsSweep());
      this.paths.note(stones, delivered, this.match.world.contacts);
      for (const contact of this.match.world.contacts) this.events.stonesTouched(contact);
      if (outcome) this.finish(outcome);
    }
  }

  wantsSweep() {
    if (this.comparison) return this.sweptAgain();
    return this.slidingTeam === PLAYER ? this.sweepRequested : this.rivalSweeps;
  }

  /** A repeated throw is swept at the moments of the first, or begun elsewhere for as many steps. */
  sweptAgain() {
    const { kind, own, way, lastThrow } = this.comparison;
    const { lastThrow: now, world: { delivered } } = this.match;
    if (kind === 'ice' || way === own) return lastThrow.swept[now.swept.length] ?? false;
    return delivered?.x >= this.challenge.timing[way] && now.sweep.steps < lastThrow.sweep.steps;
  }

  /** The skip's eye: where the stone will stop from here, what sweeping would change, and whether the rival should sweep. */
  readStone() {
    this.projectionClock = PROJECTION_EVERY * SLIDE_RATE;
    const { world } = this.match;
    const stone = world.delivered;
    const readable = stone?.moving && !stone.touched && stone.x > RELEASE_LINE;
    this.projected = readable ? { ...projectStop(world.ice, stone, undefined, 40), team: stone.team } : null;
    this.outlook = readable && this.slidingTeam === PLAYER && !this.comparison ? sweepOutlook(this.match) : null;
    this.rivalSweeps = Boolean(readable && this.slidingTeam !== PLAYER && rivalWantsSweep(world.ice, stone, this.plan));
  }

  finish({ violated, result }) {
    this.events.stonesRested();
    if (this.challenge?.retold && !this.comparison) this.kept.push(keepThrow(this.match, this.slidingTeam));
    this.projected = null;
    this.outlook = null;
    if (violated) this.events.guardRestored(this.slidingTeam);
    if (result && this.comparison) this.comparison.runs[this.comparison.way] = recordRun(this.match, this.paths);
    else if (result && this.call) this.callOutcome = this.calls.record(this.call, this.match, this.paths);
    else if (result && this.challenge && !(this.challenge.playsOn && this.match.phase === 'endScored')) this.challengeSolved = this.progress.record(this.challenge, this.match);
    if (result) this.events.endScored(result);
    else this.beginTurn();
  }
}
