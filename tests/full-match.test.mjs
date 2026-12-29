// Whole matches through the same Session the page runs, both sides throwing. node --test tests/full-match.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Session } from '../game/src/play/session.js';
import { planShot, rivalWantsSweep, SKILL } from '../game/src/play/skip-ai.js';
import { weightForSpeed } from '../game/src/core/shot-solver.js';

const quiet = new Proxy({}, { get: () => () => {} });

function playMatch(format, seed) {
  const session = new Session(quiet, seed);
  session.startMatch(format);
  const kinds = {};
  let advice = null;
  while (session.match.phase !== 'finished') {
    const { match } = session;
    if (match.phase === 'endScored') {
      const { hammer, result, end } = match;
      session.continueToNextEnd();
      const expected = result.team === null ? hammer : result.team === 'red' ? 'yellow' : 'red';
      assert.equal(match.hammer, expected);
      assert.equal(match.end, end + 1);
      assert.equal(match.throwing, expected === 'red' ? 'yellow' : 'red');
    } else if (session.canAim) {
      const run = planShot(match, session.random, SKILL.player);
      let step;
      do step = run.next(); while (!step.done);
      advice = step.value;
      session.delivery.aimAt(advice.broomY);
      session.delivery.setWeight(weightForSpeed(advice.shot.speed));
      session.delivery.turn = advice.turn;
      session.deliver();
    } else {
      if (session.slidingTeam === 'red' && session.isSliding) {
        session.sweepRequested = rivalWantsSweep(match.world.ice, match.world.delivered, advice);
      }
      const planBefore = session.plan;
      session.update(0.05, false);
      if (session.plan && session.plan !== planBefore) kinds[session.plan.kind] = (kinds[session.plan.kind] ?? 0) + 1;
    }
  }
  const { match } = session;
  for (const team of ['red', 'yellow']) {
    const sum = match.lineScore.reduce((total, e) => total + (e.team === team ? e.points : 0), 0);
    assert.equal(sum, match.score[team]);
  }
  console.log(`${format} seed ${seed}: ${match.score.red}-${match.score.yellow} after ${match.end} ends; rival shots ${JSON.stringify(kinds)}; ${match.lineScore.map((e) => `${e.end}${e.hammer[0]}>${e.team?.[0] ?? '-'}${e.points}`).join(' ')}`);
  return kinds;
}

test('club match: 8 ends of 8 stones', () => {
  const kinds = playMatch('club', 11);
  assert.ok(kinds.draw && kinds.guard && kinds.takeout);
});
for (const seed of [21, 22, 23]) test(`quick match, seed ${seed}`, () => { playMatch('quick', seed); });
