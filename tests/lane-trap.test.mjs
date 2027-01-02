// Lane Trap through the session the page uses: one board, one first throw and the same dice, with and without the
// sweeping, and the swept board once more with only its polish wiped off. node --test tests/lane-trap.test.mjs
// Run as a program it writes the whole record: node tests/lane-trap.test.mjs > tests/records/lane-trap.json
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRandom } from '../game/src/core/random.js';
import { Session } from '../game/src/play/session.js';
import { ThreeThrows } from '../game/src/play/three-throws.js';
import { SKILL, planShot } from '../game/src/play/skip-ai.js';

export const FIRST = { weight: 0.3, broomY: -1.05, turn: 1 };
const SWEEP_FROM = -16;
export const COUNTERS = {
  'back down the lane': { weight: 0.6, broomY: -1.05, turn: 1 },
  'the other side': { weight: 0.5, broomY: 1.2, turn: -1 },
  'the first throw again, swept the same': { ...FIRST, sweepFrom: SWEEP_FROM },
};
const RECORD = process.argv[1].endsWith('lane-trap.test.mjs') && !process.env.NODE_TEST_CONTEXT;
const round = (value, digits = 3) => (Number.isFinite(value) ? +value.toFixed(digits) : value);
const place = ({ id, x, y }) => ({ id, x: round(x), y: round(y) });
const signed = ({ team, points }) => (team === 'red' ? points : team ? -points : 0);
const countNow = (match) => { // the end as it would count with the stones where they lie
  const near = match.world.stones.map((s) => ({ team: s.team, d: Math.hypot(s.x, s.y) })).filter((s) => s.d < 1.829 + 0.145).sort((a, b) => a.d - b.d);
  const lead = near[0]?.team;
  const until = near.findIndex((s) => s.team !== lead);
  return lead ? `${lead} ${until < 0 ? near.length : until}` : 'nobody';
};

/** Lets the running stone finish on the session's own clock and notes its path and its contacts in order. */
function run(session, sweepFrom = Infinity) {
  const contacts = [];
  const path = [];
  session.events.stonesTouched = ({ a, b }) => contacts.push(`${a} + ${b}`);
  const { match } = session;
  const ice = match.world.ice.copy();
  const stone = match.world.delivered;
  let next = -28;
  while (session.isSliding) {
    session.sweepRequested = stone.x > sweepFrom;
    session.update(1 / 60, false);
    if (stone.x >= next && !stone.touched) { path.push([round(stone.x, 2), round(stone.y, 2), round(ice.at(stone.x, stone.y), 2)]); next = stone.x + 2; }
  }
  session.sweepRequested = false;
  const { lastThrow } = match;
  return {
    shot: { speed: round(lastThrow.shot.speed, 4), aimAngle: round(lastThrow.shot.aimAngle, 5), turn: lastThrow.shot.turn },
    sweptSeconds: round(lastThrow.sweep.steps / 100, 2), metresOnOlderPolish: round(match.throws.at(-1).polishedMetres, 2),
    pathXYPolish: path, contacts, rest: stone.inPlay ? place(stone) : 'out of play', stones: match.world.stones.map(place), count: countNow(match),
  };
}

function throwRed(session, { weight, broomY, turn }, sweepFrom) {
  const { delivery } = session;
  delivery.setWeight(weight);
  delivery.aimAt(broomY);
  if (delivery.turn !== turn) delivery.flipTurn();
  session.deliver();
  return run(session, sweepFrom);
}

const brief = (option) => ({ kind: option.kind, turn: option.turn === 1 ? 'CW' : 'CCW', to: [round(option.x, 2), round(option.y, 2)], target: option.targetId ?? null, broomY: round(option.broomY), speed: round(option.speed), value: round(option.value) });

/** Gold thinks with its usual planner and the given dice; the session then throws exactly that plan. */
function goldReplies(session, seed, { given = null } = {}) {
  const random = createRandom(seed);
  let shortlist = null;
  let plan = given;
  if (!given) {
    const thinking = planShot(session.match, random, SKILL.rival, (options) => { shortlist = options; });
    let step;
    do step = thinking.next(); while (!step.done);
    plan = step.value;
  }
  session.plan = null;
  session.thinking = { next: () => ({ done: true, value: plan }) };
  session.challengeRandom = random;
  const began = session.match.delivered;
  let called = null;
  session.events.rivalCalled = (p) => { called = p; };
  while (!session.isSliding) session.update(1, false);
  assert.equal(called, plan);
  const played = run(session);
  assert.equal(session.match.delivered, began + 1);
  return { plan, played: { candidates: shortlist?.sort((a, b) => b.value - a.value).map(brief) ?? null, chosen: brief(plan), ...played } };
}

const quiet = () => new Proxy({}, { get: (own, name) => own[name] ?? (() => {}), set: (own, name, f) => { own[name] = f; return true; } });

function afterFirst({ swept, wiped = false, first = FIRST }) {
  const session = new Session(quiet(), 5);
  session.startChallenge('lane-trap');
  const red = throwRed(session, first, swept ? SWEEP_FROM : Infinity);
  if (wiped) session.match.world.ice.dress(); // as if the ice had been cleaned: every stone stays where it is
  return { session, red };
}

function playArm(options, seed) {
  const { session, red } = afterFirst(options);
  const gold = goldReplies(session, seed);
  return { session, red, gold };
}

const differs = (a, b) => a.kind !== b.kind || a.turn !== b.turn || a.targetId !== b.targetId || Math.hypot(a.x - b.x, a.y - b.y) > 0.5;

/** One set of dice in every arm, and gold's plan for the lane thrown once more without the lane. */
function pair(seed) {
  const unswept = playArm({ swept: false }, seed);
  const lane = playArm({ swept: true }, seed);
  const wiped = playArm({ swept: true, wiped: true }, seed);
  assert.deepEqual(lane.red.stones, wiped.red.stones, 'only the polish differs');
  const { session } = afterFirst({ swept: true, wiped: true });
  session.match.deliver(lane.session.match.lastThrow.shot);
  session.slidingTeam = 'yellow';
  const swept = lane.session.match.lastThrow.swept;
  const contacts = [];
  for (let i = 0; session.match.phase === 'sliding'; i++) {
    session.match.step(swept[i] ?? false);
    for (const { a, b } of session.match.world.contacts) contacts.push(`${a} + ${b}`);
  }
  const moved = { contacts, stones: session.match.world.stones.map(place), count: countNow(session.match) };
  return { unswept, lane, wiped, sameShotWiped: moved };
}

function answer(seed, shot) {
  const { session } = playArm({ swept: true }, seed);
  const red = throwRed(session, shot, shot.sweepFrom);
  return { session, red, result: session.match.result, solved: session.challengeSolved };
}

/** Of 40 rough throws (weight within 3, broom within 10 cm), how many score; always from the same position. */
function roughly(seed, shot) {
  const { session } = playArm({ swept: true }, seed);
  const from = session.match;
  const random = createRandom(5);
  let made = 0;
  for (let i = 0; i < 40; i++) {
    const world = from.world.rehearse();
    const probe = new Session(quiet(), 5);
    probe.startChallenge('lane-trap');
    Object.assign(probe.match, { delivered: from.delivered });
    probe.match.world.stones = world.stones;
    probe.match.world.ice = from.world.ice.copy();
    probe.match.throws = [...from.throws];
    throwRed(probe, { weight: shot.weight + (random.next() - 0.5) * 0.06, broomY: shot.broomY + (random.next() - 0.5) * 0.2, turn: shot.turn }, shot.sweepFrom);
    if (probe.challengeSolved) made++;
  }
  return made;
}

if (RECORD) {
  const seeds = [11, 1, 2, 3, 4, 5, 6, 7];
  const arms = (p) => ({ unswept: { red: p.unswept.red, gold: p.unswept.gold.played }, lane: { red: p.lane.red, gold: p.lane.gold.played }, wiped: { gold: p.wiped.gold.played }, sameShotWiped: p.sameShotWiped });
  const pairs = seeds.map((seed) => [seed, pair(seed)]);
  const answers = Object.entries(COUNTERS).map(([name, shot]) => { const { red, result, solved } = answer(11, shot); return { name, thrown: shot, ...red, result: signed(result), solved, roughThrowsSolving: `${roughly(11, shot)} of 40` }; });
  console.log(JSON.stringify({
    about: 'Lane Trap. Same board, same red first throw, same dice for gold. unswept: no brooms. lane: swept from 16 m before the tee. wiped: the stones of lane, polish removed. sameShotWiped: gold\'s lane shot repeated, step for step, on the wiped ice. Seed 11 is the one the game uses. Polish 0..1 under the path is the ice as it was before the throw.',
    firstThrow: FIRST, sweepFrom: SWEEP_FROM, full: arms(pairs[0][1]), answers,
    bySeed: pairs.map(([seed, p]) => ({ seed, ...Object.fromEntries(['unswept', 'lane', 'wiped'].map((arm) => [arm, `${p[arm].gold.played.chosen.kind} ${p[arm].gold.played.chosen.turn} to ${p[arm].gold.played.chosen.to} on polish ${p[arm].gold.played.metresOnOlderPolish} m -> ${p[arm].gold.played.count}`])), sameShotWiped: p.sameShotWiped.count })),
  }, null, 1));
} else {
  test('the polish alone changes gold’s plan, its stone runs on the lane, and the end changes with it', () => {
    let other = 0;
    let turned = 0;
    for (const seed of [11, 1, 2, 3]) {
      const { lane, wiped, sameShotWiped } = pair(seed);
      if (differs(lane.gold.plan, wiped.gold.plan)) other++;
      assert.ok(lane.gold.played.metresOnOlderPolish > 10 && wiped.gold.played.metresOnOlderPolish === 0);
      if (/^yellow/.test(lane.gold.played.count) && /^red/.test(wiped.gold.played.count)) turned++;
      console.log(`trap seed ${seed}: lane ${lane.gold.played.chosen.kind} ${lane.gold.played.chosen.turn} -> ${lane.gold.played.count}; wiped ${wiped.gold.played.chosen.kind} ${wiped.gold.played.chosen.turn} -> ${wiped.gold.played.count}; same shot wiped -> ${sameShotWiped.count}`);
      if (seed === 11) {
        assert.match(lane.gold.played.count, /^yellow/);
        assert.match(wiped.gold.played.count, /^red/);
        assert.notEqual(sameShotWiped.count, lane.gold.played.count);
      }
    }
    assert.ok(other >= 3 && turned >= 3, `${other} other plans, ${turned} turned ends of 4`);
  });

  test('the page’s own reply is the recorded one, and red can answer it', () => {
    for (const [name, shot] of Object.entries(COUNTERS)) {
      const session = new Session(quiet(), 5);
      session.startChallenge('lane-trap');
      throwRed(session, FIRST, SWEEP_FROM);
      while (!session.canAim) session.update(0.05, true); // gold thinks, throws and sweeps by itself
      const own = session.match.world.stones.map(place);
      assert.deepEqual(own, playArm({ swept: true }, 11).session.match.world.stones.map(place));
      throwRed(session, shot, shot.sweepFrom);
      console.log(`trap answer, ${name}: red ${signed(session.match.result)}`);
      assert.equal(session.challengeSolved, session.match.result.team === 'red');
      // The draw that made the lane is no answer when it is simply repeated; hit weight down the same line is.
      if (name === 'back down the lane') assert.deepEqual([signed(session.match.result), session.challengeSolved], [2, true]);
      if (name.startsWith('the first throw again')) assert.deepEqual([signed(session.match.result), session.challengeSolved], [-1, false]);
      // The replay is the same three throws by the same physics, and ends on the very same stones.
      const replay = new ThreeThrows(session.story);
      while (!replay.isOver) replay.update(1 / 30);
      assert.deepEqual(replay.world.stones.filter((s) => s.inPlay).map(place), session.match.world.stones.map(place));
    }
    const made = roughly(11, COUNTERS['back down the lane']);
    console.log(`trap answer under a rough hand: ${made} of 40`);
    assert.ok(made >= 30);
  });

  test('scoring without gold on the lane does not solve it', () => {
    const { session } = afterFirst({ swept: true, wiped: true });
    goldReplies(session, 11);
    throwRed(session, { weight: 0.35, broomY: -1.65, turn: 1 });
    assert.equal(session.match.result.team, 'red');
    assert.equal(session.challengeSolved, false);
  });
}
