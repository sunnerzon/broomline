// Game-facing sound. Safe to call at any time: without Web Audio, before
// unlock, or while the context is suspended, every method quietly does nothing.

import {
  CALL_KINDS, aimTickSound, broomScrub, createMaster, endBellSound, graniteClack,
  loseSting, prepareBuffers, roomTone, scoreSting, skipCall, stoneRelease,
  stoneRumble, turnFlipSound, winSting,
} from './sound-recipes.js';

const MOVING_SPEED = 0.015; // m/s; slower than this is silent
const UPDATE_GAP = 0.03; // s between parameter changes of the running sounds
const IDLE_SECONDS = 0.6; // silent time before a running sound is torn down
const HIT_GAP = 0.024; // s between clacks of a cluster
const HIT_BACKLOG = 0.17; // s; hits queued later than this are dropped
const TICK_GAP = 0.035;

const finite = (value) => (Number.isFinite(value) ? value : 0);

export class RinkAudio {
  #context = null;
  #master = null;
  #muted = false;
  #rumble = null;
  #scrub = null;
  #lastMoving = 0;
  #lastSweeping = 0;
  #lastUpdate = -1;
  #wasSweeping = false;
  #nextHit = 0;
  #hitCount = 0;
  #lastTick = -1;
  #sting = null;
  #call = null;

  /** Call from a user gesture. Safe to repeat; also revives a suspended context. */
  unlock() {
    this.#safely(() => {
      if (!this.#context) this.#open();
      if (this.#context && this.#context.state !== 'running') this.#resume();
    });
  }

  get muted() {
    return this.#muted;
  }

  setMuted(muted) {
    this.#muted = Boolean(muted);
    this.#safely(() => {
      if (!this.#master) return;
      const now = this.#context.currentTime;
      this.#master.volume.cancelScheduledValues(now);
      this.#master.volume.setTargetAtTime(this.#muted ? 0 : 1, now, 0.02);
    });
  }

  /** Call every frame with the fastest stone's speed and the sweeping state. */
  update({ stoneSpeed = 0, sweeping = false } = {}) {
    if (!this.#running) return;
    this.#safely(() => {
      const now = this.#context.currentTime;
      const active = Boolean(sweeping);
      if (now - this.#lastUpdate < UPDATE_GAP && active === this.#wasSweeping) return;
      this.#lastUpdate = now;
      this.#wasSweeping = active;
      this.#updateRumble(finite(stoneSpeed), now);
      this.#updateScrub(active, now);
    });
  }

  /** Stones collide at a closing speed in m/s. */
  hit(force) {
    const strength = finite(force);
    if (strength <= 0) return;
    this.#play((context, out, now) => {
      const time = Math.max(now, this.#nextHit);
      if (time - now > HIT_BACKLOG) return;
      this.#nextHit = time + HIT_GAP;
      graniteClack(context, out, time, { force: strength, variant: this.#hitCount++ });
    });
  }

  release() {
    this.#play(stoneRelease);
  }

  aimTick() {
    this.#play((context, out, now) => {
      if (now - this.#lastTick < TICK_GAP) return;
      this.#lastTick = now;
      aimTickSound(context, out, now);
    });
  }

  turnFlip() {
    this.#play(turnFlipSound);
  }

  /** Points of the finished end; 0 is a blank end. */
  score(points, mine) {
    this.#playSting(scoreSting, { points: finite(points), mine: Boolean(mine) });
  }

  endBell() {
    this.#play(endBellSound);
  }

  win() {
    this.#playSting(winSting);
  }

  lose() {
    this.#playSting(loseSting);
  }

  /** Skip's wordless call: 'sweep', 'hurry' or 'up'. */
  call(kind) {
    if (!CALL_KINDS.includes(kind)) return;
    this.#play((context, out, now) => {
      this.#call?.stop(now, 0.05);
      this.#call = skipCall(context, out, now, { kind });
    });
  }

  get #running() {
    return this.#context?.state === 'running';
  }

  #open() {
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) return;
    const context = new Context({ latencyHint: 'interactive' });
    this.#context = context;
    prepareBuffers(context);
    this.#master = createMaster(context, context.destination);
    this.#master.volume.value = this.#muted ? 0 : 1;
    roomTone(context, this.#master.input, context.currentTime);
    globalThis.document?.addEventListener('visibilitychange', () => {
      this.#safely(() => {
        if (document.hidden) context.suspend().catch(() => {});
        else this.#resume();
      });
    });
  }

  #resume() {
    this.#context.resume().catch(() => {});
  }

  #updateRumble(speed, now) {
    const moving = speed > MOVING_SPEED;
    if (moving) {
      this.#lastMoving = now;
      this.#rumble ??= stoneRumble(this.#context, this.#master.input, now);
    }
    if (!this.#rumble) return;
    if (now - this.#lastMoving > IDLE_SECONDS) {
      this.#rumble.stop(now);
      this.#rumble = null;
    } else {
      this.#rumble.set(moving ? speed : 0, now);
    }
  }

  #updateScrub(active, now) {
    if (active) {
      this.#lastSweeping = now;
      this.#scrub ??= broomScrub(this.#context, this.#master.input, now);
    }
    if (!this.#scrub) return;
    if (now - this.#lastSweeping > IDLE_SECONDS) {
      this.#scrub.stop(now);
      this.#scrub = null;
    } else {
      this.#scrub.set(active, now);
    }
  }

  #play(recipe, options) {
    if (this.#muted || !this.#running) return null;
    return this.#safely(() => recipe(this.#context, this.#master.input, this.#context.currentTime, options));
  }

  // Only one melody at a time: a newer one fades the older out.
  #playSting(recipe, options) {
    this.#play((context, out, now) => {
      this.#sting?.stop(now);
      this.#sting = recipe(context, out, now, options);
    });
  }

  // Sound is optional: a failing audio device must never stop the game.
  #safely(action) {
    try {
      return action();
    } catch {
      return null;
    }
  }
}
