// When you sweep: one throw, one length of sweeping, two places to begin it. node --test tests/sweep-timing.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { angleToBroom, weightToSpeed } from '../game/src/core/shot-solver.js';
import { STEP } from '../game/src/core/stone-physics.js';
import { Session } from '../game/src/play/session.js';

const STEPS = 500;
const STARTS = { early: -28, late: -16 };

/** The player's throw in Double for the Win, swept from `start` for so many steps. */
function throwSwept({ start, steps = STEPS, weight = 0.74, broomY = 0 }) {
  const session = new Session(new Proxy({}, { get: () => () => {} }), 5);
  session.startChallenge('double-for-the-win');
  session.release({ speed: weightToSpeed(weight), aimAngle: angleToBroom(broomY), turn: 1 });
  while (session.isSliding) {
    const { match } = session;
    session.sweepRequested = match.world.delivered.x >= start && match.lastThrow.sweep.steps < steps;
    session.slide(STEP);
  }
  return session;
}
const finish = (session) => { while (session.isSliding) session.slide(1); };
const facts = ({ result, score, met, sweep, winner }) => [result.team, result.points, `${score.red}:${score.yellow}`, winner, met, sweep.steps];

const EXPECTED = {
  early: ['yellow', 1, '1:3', 'yellow', ['yellow-guard'], STEPS],
  late: ['red', 3, '4:2', 'red', ['yellow-shot', 'red-second'], STEPS],
};

for (const [own, other] of [['early', 'late'], ['late', 'early']]) {
  test(`swept ${own} by the player, then ${other} by the page: as many steps, another stone, another winner`, () => {
    const session = throwSwept({ start: STARTS[own] });
    assert.equal(session.otherTime, other);
    assert.equal(session.canCompare, false);
    session.sweepAgain(other);
    const kept = JSON.stringify(session.comparison.runs[own]);
    finish(session);
    const runs = session.bothRuns;
    assert.deepEqual(Object.keys(runs), ['early', 'late']);
    for (const way of ['early', 'late']) {
      assert.deepEqual(facts(runs[way]), EXPECTED[way]);
      const { from, to } = runs[way].sweep;
      console.log(`timing ${own} first / ${way}: ${STEPS} steps from ${from.toFixed(3)} to ${to.toFixed(3)}, meets ${runs[way].met}, ${facts(runs[way])[2]}`);
    }
    assert.deepEqual(runs.early.shot, runs.late.shot);
    assert.deepEqual([...runs.early.ice.polish], [...runs.late.ice.polish]);
    session.sweepAgain(own);
    finish(session);
    assert.equal(JSON.stringify(session.bothRuns[own]), kept, 'the player’s own way comes out the same again');
    assert.equal(session.progress.count, own === 'late' ? 1 : 0, 'a comparison is never counted');
  });
}

test('the difference is no knife edge: near throws and other lengths keep it', () => {
  const winners = (change) => ['early', 'late'].map((way) => throwSwept({ start: STARTS[way], ...change }).match.winner).join();
  let kept = 0;
  for (const weight of [0.725, 0.74, 0.755]) for (const broomY of [-0.05, 0, 0.05]) if (winners({ weight, broomY }) === 'yellow,red') kept++;
  console.log(`timing: ${kept} of 9 near throws are lost early and won late`);
  assert.equal(kept, 6);
  for (const steps of [470, 530]) assert.equal(winners({ steps }), 'yellow,red');
});

test('it is only offered where a challenge has two times and the stone was really swept', () => {
  assert.equal(throwSwept({ start: -16, steps: 50 }).otherTime, null);
  const session = throwSwept({ start: -16 });
  session.challenge = { ...session.challenge, timing: undefined };
  assert.equal(session.otherTime, null);
});
