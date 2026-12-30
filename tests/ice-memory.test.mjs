// Ice memory and the three challenges on the real physics. node --test tests/ice-memory.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BurnishedIce } from '../game/src/core/burnished-ice.js';
import { angleToBroom, projectStop, tracePath, weightToSpeed } from '../game/src/core/shot-solver.js';
import { createRandom } from '../game/src/core/random.js';
import { ChallengeProgress, findChallenge, setUpChallenge } from '../game/src/play/challenges.js';
import { Match } from '../game/src/play/match.js';
import { planShot } from '../game/src/play/skip-ai.js';
import { Session } from '../game/src/play/session.js';

const shotFor = ({ weight, broomY, turn }) => ({ speed: weightToSpeed(weight), aimAngle: angleToBroom(broomY), turn });
const total = (ice) => ice.polish.reduce((sum, p) => sum + p, 0);

/** Throws without any sweeping and reports the stone, its path and the real count. */
function throwUnswept(match, shot) {
  match.deliver(shotFor(shot));
  const stone = match.world.delivered;
  const path = [];
  while (!match.step(false)) path.push([stone.x, stone.y]);
  return { x: stone.x, y: stone.y, path, result: match.result };
}

/** Sideways travel between two points down the sheet. */
function bendBetween(path, fromX, toX) {
  const at = (x) => path.find((p) => p[0] >= x);
  const near = at(fromX);
  const far = at(toX);
  const early = path.find((p) => p[0] >= fromX + 0.5);
  const slope = (early[1] - near[1]) / (early[0] - near[0]);
  return Math.abs(far[1] - (near[1] + slope * (far[0] - near[0])));
}

test('Read the Ice: the same unswept throw solves it on the polished path and fails on fresh ice', () => {
  const challenge = findChallenge('read-the-ice');
  const shot = { weight: 0.43, broomY: -1.4, turn: 1 };
  const runs = [false, true].map((freshIce) => {
    const match = setUpChallenge(challenge, { freshIce });
    const run = throwUnswept(match, shot);
    return { ...run, solved: challenge.isSolved(match), bend: bendBetween(run.path, -13, -1) };
  });
  const [polished, fresh] = runs;
  for (const [name, run] of [['polished', polished], ['fresh', fresh]]) {
    console.log(`${name}: stops (${run.x.toFixed(3)}, ${run.y.toFixed(3)}), bend from x -13 to -1 ${run.bend.toFixed(3)} m, ${run.result.team} ${run.result.points}, solved ${run.solved}`);
  }
  assert.ok(polished.solved);
  assert.ok(!fresh.solved);
  assert.ok(polished.x > fresh.x + 0.3, 'further');
  assert.ok(polished.bend < fresh.bend - 0.05, 'straighter');
  const again = throwUnswept(setUpChallenge(challenge), shot);
  assert.deepEqual([again.x, again.y], [polished.x, polished.y]);
});

test('Read the Ice is solved by a whole region of throws, not one lucky number', () => {
  const challenge = findChallenge('read-the-ice');
  let onlyPolished = 0;
  for (const weight of [0.42, 0.43]) {
    for (const broomY of [-1.6, -1.4, -1.2]) {
      const [polished, fresh] = [false, true].map((freshIce) => {
        const match = setUpChallenge(challenge, { freshIce });
        throwUnswept(match, { weight, broomY, turn: 1 });
        return challenge.isSolved(match);
      });
      if (polished && !fresh) onlyPolished++;
    }
  }
  assert.equal(onlyPolished, 6);
});

test('guides, forecasts and the rival’s rehearsals never touch the real ice', () => {
  const match = setUpChallenge(findChallenge('read-the-ice'));
  const { ice } = match.world;
  const before = Float32Array.from(ice.polish);
  tracePath(ice, shotFor({ weight: 0.5, broomY: -1, turn: 1 }));
  match.deliver(shotFor({ weight: 0.4, broomY: -1.4, turn: 1 }));
  for (let i = 0; i < 900; i++) match.step(false);
  projectStop(ice, match.world.delivered);
  match.world.rehearse().settle(() => false);
  assert.throws(() => match.world.rehearse().settle(() => true), /must not sweep/);
  const planned = new Match({ hammer: 'red' });
  planned.world.ice = ice;
  const run = planShot(planned, createRandom(1));
  while (!run.next().done);
  assert.deepEqual(ice.polish, before);
});

test('polish settles to 88 percent after a stone and is gone after the end', () => {
  const ice = new BurnishedIce();
  ice.burnish(-10, 0, 1);
  assert.equal(ice.at(-10, 0), 1);
  ice.settle();
  assert.ok(Math.abs(ice.at(-10, 0) - 0.88) < 1e-6);
  const match = new Match();
  match.world.ice.burnish(-10, 0, 1);
  match.startEnd('red');
  assert.equal(total(match.world.ice), 0);
});

test('the one-stone challenges are judged by the count and tick off one by one', () => {
  const progress = new ChallengeProgress();
  const attempt = (id, shot) => {
    const match = setUpChallenge(findChallenge(id));
    throwUnswept(match, shot);
    return [progress.record(findChallenge(id), match), match.result.points];
  };
  assert.deepEqual(attempt('around-the-guard', { weight: 0.82, broomY: 0.16, turn: 1 }), [false, 2]); // two points are not this problem's answer
  assert.equal(attempt('around-the-guard', { weight: 0.48, broomY: 0, turn: 1 })[0], false);
  assert.equal(progress.count, 0);
  assert.deepEqual(attempt('around-the-guard', { weight: 0.48, broomY: -1.55, turn: 1 }), [true, 1]);
  assert.equal(progress.nextOpen('around-the-guard').id, 'read-the-ice');
  assert.deepEqual(attempt('read-the-ice', { weight: 0.43, broomY: -1.4, turn: 1 }), [true, 1]);
  assert.deepEqual(attempt('double-for-the-win', { weight: 0.74, broomY: 1.33, turn: -1 }), [true, 2]);
  assert.deepEqual([progress.count, progress.nextOpen().id], [3, 'make-your-own-line']);
});

test('a match left between ends for a challenge comes back exactly as it stood', () => {
  const session = new Session(new Proxy({}, { get: () => () => {} }), 5);
  session.startMatch('quick');
  const { match } = session;
  match.delivered = match.stonesInEnd;
  match.closeEnd();
  session.startChallenge('around-the-guard');
  session.startChallenge('read-the-ice');
  assert.equal(session.challenge.id, 'read-the-ice');
  session.resumeMatch();
  assert.equal(session.match, match);
  assert.deepEqual([session.challenge, session.match.phase], [null, 'endScored']);
});
