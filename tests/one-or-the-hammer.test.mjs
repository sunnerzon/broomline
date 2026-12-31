// One or the Hammer: both choices are there on the real physics, they leave what the rules say, and
// the final end that follows is really played. node --test tests/one-or-the-hammer.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { weightForSpeed } from '../game/src/core/shot-solver.js';
import { ONE_OR_THE_HAMMER } from '../game/src/play/one-or-the-hammer.js';
import { nextHammer } from '../game/src/core/curling-rules.js';
import { Session } from '../game/src/play/session.js';
import { SKILL, planShot } from '../game/src/play/skip-ai.js';

const TAKE_ONE = { weight: 0.58, broomY: 1.05, turn: -1 };
const BLANK = { weight: 0.88, broomY: -0.45, turn: 1 };

function open(seed = 5) {
  const session = new Session(new Proxy({}, { get: () => () => {} }), seed);
  session.startChallenge('one-or-the-hammer');
  return session;
}

function throwStone(session, { weight, broomY, turn }) {
  const { delivery } = session;
  delivery.setWeight(weight);
  delivery.aimAt(broomY);
  if (delivery.turn !== turn) delivery.flipTurn();
  session.deliver();
  while (session.isSliding) session.update(1 / 60, false);
}

const standing = ({ result, score, hammerNext, phase }) => [result.team, result.points, `${score.red}:${score.yellow}`, hammerNext, phase];

test('a point gives gold the hammer, a blank end leaves it with red, a miss gives gold a steal', () => {
  const after = (shot) => { const session = open(); throwStone(session, shot); return standing(session.match); };
  assert.deepEqual(after(TAKE_ONE), ['red', 1, '3:1', 'yellow', 'endScored']);
  assert.deepEqual(after(BLANK), [null, 0, '2:1', 'red', 'endScored']);
  assert.deepEqual(after({ weight: 0.48, broomY: 0, turn: 1 }), ['yellow', 1, '2:2', 'red', 'endScored']);
});

test('the ends already played pass the hammer on by the rules, up to the end on the ice', () => {
  const { situation } = ONE_OR_THE_HAMMER;
  const hammers = [...situation.lineScore.map(({ hammer }) => hammer), open().match.hammer];
  situation.lineScore.forEach((end, i) => assert.equal(nextHammer(end.hammer, end), hammers[i + 1], `end ${end.end}`));
  const total = (team) => situation.lineScore.reduce((sum, end) => sum + (end.team === team ? end.points : 0), 0);
  assert.deepEqual({ red: total('red'), yellow: total('yellow') }, situation.score);
});

test('the point is the safer stone; the blank end asks for a better one', () => {
  const near = (shot, wanted) => {
    let made = 0;
    for (const weight of [-0.03, 0, 0.03]) for (const broomY of [-0.1, 0, 0.1]) {
      const session = open();
      throwStone(session, { ...shot, weight: shot.weight + weight, broomY: shot.broomY + broomY });
      if (session.match.result.team === wanted) made++;
    }
    return made;
  };
  const [one, blank] = [near(TAKE_ONE, 'red'), near(BLANK, null)];
  console.log(`of 9 near throws: +1 ${one}, blank ${blank}`);
  assert.equal(one, 9);
  assert.ok(blank >= 5 && blank < one);
});

/** The final end, red's stones called by the same planner, thrown through the page's own session. */
function playOut(session) {
  session.continueToNextEnd();
  while (session.match.phase !== 'finished') {
    if (session.match.phase === 'endScored') session.continueToNextEnd();
    if (session.canAim) {
      const run = planShot(session.match, session.random, SKILL.player);
      let step;
      do step = run.next(); while (!step.done);
      throwStone(session, { weight: weightForSpeed(step.value.shot.speed), broomY: step.value.broomY, turn: step.value.turn });
    } else session.update(0.05, true);
  }
}

for (const [name, shot, hammer] of [['one', TAKE_ONE, 'yellow'], ['blank', BLANK, 'red']]) {
  test(`after ${name}, eight more stones decide the match and only a win solves it`, () => {
    const session = open();
    throwStone(session, shot);
    assert.equal(session.problem, ONE_OR_THE_HAMMER);
    assert.equal(session.progress.count, 0);
    playOut(session);
    const { match } = session;
    assert.equal(session.problem, null);
    assert.equal(match.lineScore[3].hammer, hammer);
    assert.equal(match.delivered, match.stonesInEnd);
    assert.equal(session.challengeSolved, match.winner === 'red');
    assert.equal(session.progress.count, match.winner === 'red' ? 1 : 0);
    assert.equal(session.canCompare, false);
    console.log(`after ${name}: ${JSON.stringify(match.lineScore.slice(2))}, ${match.winner} wins ${match.score.red}:${match.score.yellow}`);
  });
}

test('choosing again puts everything back, and the challenge itself is never changed', () => {
  const session = open();
  throwStone(session, TAKE_ONE);
  session.startChallenge('one-or-the-hammer');
  const { match } = session;
  assert.deepEqual([match.end, match.score, match.lineScore.length, match.throwing, match.stonesLeft('red'), match.isFinalStone], [3, { red: 2, yellow: 1 }, 2, 'red', 1, false]);
  assert.deepEqual(match.world.stones.map(({ id, x, y }) => [id, x, y]), ONE_OR_THE_HAMMER.stones.map(({ id, x, y }) => [id, x, y]));
  assert.ok(match.world.ice.polish.every((p) => p === 0));
});
