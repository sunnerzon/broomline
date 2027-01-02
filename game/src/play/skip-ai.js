import { isInHouse, isProtectedGuard, otherTeam } from '../core/sheet.js';
import { createStone } from '../core/stone-physics.js';
import { angleToBroom, projectStop, solveBroom, speedToStopAt } from '../core/shot-solver.js';
import { guardZoneViolated, protectedGuards, scoreEnd } from '../core/curling-rules.js';
import { withHandError } from './delivery.js';
import { finishedEndValue, openEndValue } from './position-value.js';

export const SKILL = {
  player: { weight: 0.0022, line: 0.0006 },
  rival: { weight: 0.0045, line: 0.0022 },
};
const THROWN_SHORT = 0.9;    // metres
const JUDGE_WEIGHT_FROM = -15; // the skip watches the first half before calling the brooms
const SHORTLIST = 7;
const REHEARSALS = 7;

const DRAW_SPOTS = [[0, 0], [-0.7, 0], [0.45, 0], [-0.3, 0.55], [-0.3, -0.55], [0.1, 1.05], [0.1, -1.05], [-1.35, 0]];
const GUARD_SPOTS = [[-2.7, 0], [-3.7, 0.1], [-3.2, 1.25], [-3.2, -1.25]];
const HIT_SPEEDS = [2.5, 2.85, 3.25];
const HIT_OFFSETS = [0, 0.11, -0.11];

/** Every shot a skip would consider here: draws, guards and take-outs with either turn. */
function* callOptions(match, team) {
  const stones = match.world.stones;
  const shotStone = scoreEnd(stones).counting[0];
  const covers = stones.filter((s) => s.id === shotStone && s.team === team).map((s) => [-2.7, s.y]);
  for (const turn of [1, -1]) {
    for (const [x, y] of DRAW_SPOTS) yield { kind: 'draw', x, y, turn, speed: speedToStopAt(x) };
    if (match.delivered < match.stonesInEnd - 1) {
      for (const [x, y] of [...GUARD_SPOTS, ...covers]) yield { kind: 'guard', x, y, turn, speed: speedToStopAt(x) };
    }
    for (const target of stones) {
      if (target.team === team || (match.guardZoneOpen && isProtectedGuard(target))) continue;
      if (!isInHouse(target) && match.delivered < 2) continue;
      for (const speed of HIT_SPEEDS) {
        for (const offset of HIT_OFFSETS) {
          yield { kind: 'takeout', x: target.x, y: target.y + offset, turn, speed, targetId: target.id };
        }
      }
    }
  }
}

/**
 * A skip's plan for the end, as a lean on otherwise close calls: build with guards early
 * and when behind, keep the sheet clean when ahead or late in the end.
 */
export function tacticalLean(kind, match, team) {
  const lead = match.score[team] - match.score[otherTeam(team)];
  const progress = match.delivered / match.stonesInEnd;
  if (match.delivered === match.stonesInEnd - 1) return 0; // last stone: only the count matters
  const chasing = lead < 0 || (lead === 0 && match.hammer !== team);
  if (kind === 'guard') return (progress < 0.3 ? 0.6 : progress < 0.7 ? 0.3 : 0) + (chasing ? 0.2 : -0.15);
  if (kind === 'draw') return progress < 0.8 && chasing ? 0.25 : 0.1;
  return lead > 0 ? 0.15 : 0;
}

function rehearse(match, team, shot) {
  const world = match.world.rehearse();
  const guards = match.guardZoneOpen ? protectedGuards(world.stones, team) : [];
  world.deliver(createStone('rehearsal', team, 0, 0), shot);
  world.settle();
  const stones = guardZoneViolated(guards, world.stones) ? match.world.stones : world.stones;
  const stonesToCome = match.stonesInEnd - match.delivered - 1;
  return stonesToCome === 0
    ? finishedEndValue(scoreEnd(stones), team, match)
    : openEndValue(stones, team, match, stonesToCome);
}

/**
 * Chooses a shot by rehearsing real deliveries: every call once, then the best few again
 * with hand errors, so a brave shot is played only when it survives a normal miss.
 * A generator, so the page can spread the thinking over frames. `listen` only hears the shortlist, for the record.
 */
export function* planShot(match, random, skill = SKILL.rival, listen = null) {
  const team = match.throwing;
  const options = [];
  for (const call of callOptions(match, team)) {
    const lean = tacticalLean(call.kind, match, team);
    const broomY = solveBroom(match.world.ice, call);
    const shot = { speed: call.speed, aimAngle: angleToBroom(broomY), turn: call.turn };
    options.push({ ...call, broomY, shot, lean, value: rehearse(match, team, shot) + lean });
    yield;
  }
  options.sort((a, b) => b.value - a.value);
  const shortlist = options.slice(0, SHORTLIST);
  for (const option of shortlist) {
    let total = option.value;
    for (let i = 0; i < REHEARSALS; i++) {
      total += rehearse(match, team, withHandError(option.shot, random, skill)) + option.lean;
      yield;
    }
    option.value = total / (REHEARSALS + 1);
  }
  listen?.(shortlist);
  return shortlist.reduce((best, option) => (option.value > best.value ? option : best));
}

/**
 * The delivery for a planned shot. Draws and guards are let go a little light on purpose:
 * brooms can add length but never take it away.
 */
export function releaseForSweepers(ice, plan) {
  if (plan.kind === 'takeout') return plan.shot;
  const speed = speedToStopAt(plan.x - THROWN_SHORT);
  const broomY = solveBroom(ice, { x: plan.x - THROWN_SHORT, y: plan.y, speed, turn: plan.turn });
  return { speed, aimAngle: angleToBroom(broomY), turn: plan.turn };
}

/** The rival's own sweeping call, made from the running stone and the shot that was wanted. */
export function rivalWantsSweep(ice, stone, plan) {
  if (!stone?.moving || stone.touched) return false;
  if (plan.kind === 'takeout') {
    if (stone.x > plan.x) return false;
    const arrival = projectStop(ice, stone, plan.x);
    return arrival.x < plan.x - 0.05 || (arrival.y - plan.y) * plan.turn > 0.05;
  }
  if (stone.x < JUDGE_WEIGHT_FROM) return false;
  const stop = projectStop(ice, stone);
  if (stop.x < plan.x - 0.08) return true;
  return (stop.y - plan.y) * plan.turn > 0.2 && stop.x < plan.x + 0.25;
}
