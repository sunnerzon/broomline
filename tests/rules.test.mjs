// Rules, sweeping and the opening problem, checked on the real physics. node --test tests/rules.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MEASURE_TOLERANCE, nextHammer, scoreEnd } from '../game/src/core/curling-rules.js';
import { angleToBroom, speedToStopAt, weightToSpeed } from '../game/src/core/shot-solver.js';
import { StoneWorld, createStone } from '../game/src/core/stone-physics.js';
import { Match } from '../game/src/play/match.js';

const stone = (id, team, x, y) => createStone(id, team, x, y);

/** Plays one shot of a match to rest; `sweepFrom` is where the brooms go down. */
function play(match, { weight, speed = weightToSpeed(weight), broomY, turn, sweepFrom = Infinity }) {
  match.deliver({ speed, aimAngle: angleToBroom(broomY), turn });
  let outcome = null;
  while (!outcome) outcome = match.step((match.world.delivered?.x ?? -99) > sweepFrom);
  return outcome;
}

test('only stones closer than the best rival stone count, and a biter counts', () => {
  assert.deepEqual(scoreEnd([stone('a', 'red', 0.2, 0), stone('b', 'red', 1.2, 0), stone('c', 'yellow', 0, 0.9)]), { team: 'red', points: 1, counting: ['a'], level: false });
  assert.equal(scoreEnd([stone('a', 'yellow', 0, 1.95)]).points, 1);
  assert.equal(scoreEnd([stone('a', 'yellow', 0, 1.99)]).team, null);
});

test('level closest stones of both sides blank the end, whatever the array order', () => {
  const stones = [stone('a', 'red', 0.5, 0), stone('b', 'yellow', 0, 0.5), stone('c', 'red', 0.9, 0)];
  for (const order of [stones, [...stones].reverse()]) {
    assert.deepEqual(scoreEnd(order), { team: null, points: 0, counting: [], level: true });
  }
  assert.equal(scoreEnd([stone('a', 'red', 0.5 + MEASURE_TOLERANCE / 2, 0), stone('b', 'yellow', 0, 0.5)]).team, null);
  assert.equal(scoreEnd([stone('a', 'red', 0.5 + MEASURE_TOLERANCE * 3, 0), stone('b', 'yellow', 0, 0.5)]).team, 'yellow');
});

test('a second stone level with the best rival stone does not count', () => {
  const stones = [stone('a', 'red', 0.2, 0), stone('b', 'red', 0.8, 0), stone('c', 'yellow', 0, 0.8)];
  for (const order of [stones, [...stones].reverse()]) {
    assert.deepEqual([scoreEnd(order).team, scoreEnd(order).counting], ['red', ['a']]);
  }
});

test('an end blanked by level stones keeps the hammer where it was', () => {
  const match = new Match({ hammer: 'red' });
  match.world.stones = [stone('a', 'red', 0.5, 0), stone('b', 'yellow', 0, 0.5)];
  match.delivered = match.stonesInEnd;
  match.closeEnd();
  assert.deepEqual([match.phase, match.score, match.hammerNext], ['endScored', { red: 0, yellow: 0 }, 'red']);
  match.nextEnd();
  assert.deepEqual([match.end, match.hammer, match.throwing], [2, 'red', 'yellow']);
});

test('a spent crew stops for the rest of the stone', () => {
  const match = new Match();
  match.deliver({ speed: speedToStopAt(0), aimAngle: 0, turn: 1 });
  let sweptAfterSpent = 0;
  let wasSpent = false;
  while (!match.step(true)) {
    wasSpent ||= match.crew.spent;
    if (match.crew.spent && match.crew.working) sweptAfterSpent++;
  }
  assert.ok(wasSpent);
  assert.deepEqual([match.crew.spent, match.crew.energy], [false, 1]); // rested for the next stone
  assert.ok(sweptAfterSpent <= 1); // the step that used the last of it
});

test('scoring gives the hammer away, a blank keeps it', () => {
  assert.equal(nextHammer('red', { team: 'red' }), 'yellow');
  assert.equal(nextHammer('red', { team: 'yellow' }), 'red');
  assert.equal(nextHammer('red', { team: null }), 'red');
});

test('sweeping the same delivery carries it further with less curl', () => {
  const shot = { speed: speedToStopAt(-1), aimAngle: 0, turn: 1 };
  const [plain, swept] = [false, true].map((sweep) => {
    const match = new Match();
    match.deliver(shot);
    const running = match.world.delivered;
    while (!match.step(sweep && running.x > -16));
    return running;
  });
  console.log(`unswept (${plain.x.toFixed(2)}, ${plain.y.toFixed(2)}) swept (${swept.x.toFixed(2)}, ${swept.y.toFixed(2)})`);
  assert.ok(swept.x > plain.x + 1.5);
  assert.ok(swept.y < plain.y);
});

test('the free guard zone puts an early-removed guard back and takes the thrown stone off', () => {
  const match = new Match({ hammer: 'red' });
  match.world.stones = [stone('g', 'red', -3, 0)];
  const outcome = play(match, { speed: 3.4, broomY: -0.05, turn: 1 });
  assert.equal(outcome.violated, true);
  assert.deepEqual(match.world.stones.map((s) => [s.id, s.x, s.y]), [['g', -3, 0]]);
});

test('the opening layout gives all three results through play', () => {
  const draw = Match.lastStone();
  play(draw, { weight: 0.48, broomY: -1.55, turn: 1 });
  assert.deepEqual([draw.result.team, draw.result.points, draw.phase], ['red', 1, 'endScored']);
  draw.nextEnd();
  assert.deepEqual([draw.isExtraEnd, draw.hammer, draw.score], [true, 'yellow', { red: 2, yellow: 2 }]);

  let win = null;
  for (let broomY = -0.6; broomY < 0.4 && !win; broomY += 0.02) {
    const match = Match.lastStone();
    play(match, { weight: 0.82, broomY, turn: 1 });
    if (match.result.team === 'red' && match.result.points === 2) win = { match, broomY };
  }
  console.log(`take-out broom ${win?.broomY.toFixed(2)}`);
  assert.equal(win.match.winner, 'red');

  const miss = Match.lastStone();
  play(miss, { weight: 0.48, broomY: 0, turn: 1 });
  assert.equal(miss.winner, 'yellow');
});

test('sides alternate and the hammer throws last', () => {
  const match = new Match({ format: 'club', hammer: 'yellow' });
  assert.equal(match.throwing, 'red');
  match.delivered = match.stonesInEnd - 1;
  assert.equal(match.throwing, 'yellow');
  assert.deepEqual([match.stonesLeft('red'), match.stonesLeft('yellow')], [0, 1]);
  match.deliver({ speed: 2, aimAngle: 0, turn: 1 });
  assert.deepEqual([match.stonesLeft('red'), match.stonesLeft('yellow')], [0, 0]);
});
