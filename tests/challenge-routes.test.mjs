// Every challenge has two different ways that work on the real physics, and in Make Your Own Line
// the last stone lives on the lane red swept itself. node --test tests/challenge-routes.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { angleToBroom, weightToSpeed } from '../game/src/core/shot-solver.js';
import { CHALLENGES, findChallenge, setUpChallenge } from '../game/src/play/challenges.js';
import { Session } from '../game/src/play/session.js';

const ONE_STONE_ROUTES = {
  'around-the-guard': [
    { name: 'wide curl', weight: 0.47, broomY: -1.6, turn: 1, touches: null },
    { name: 'the gap', weight: 0.47, broomY: 1.27, turn: -1, touches: null },
  ],
  'read-the-ice': [
    { name: 'polished lane', weight: 0.44, broomY: -1.5, turn: 1, touches: null, polished: true },
    { name: 'fresh side', weight: 0.47, broomY: 1.09, turn: -1, touches: null, polished: false },
  ],
  'double-for-the-win': [
    { name: 'hit gold direct', weight: 0.77, broomY: 0.01, turn: 1, touches: 'yellow-shot' },
    { name: 'raise your own red', weight: 0.74, broomY: 1.33, turn: -1, touches: 'red-corner' },
  ],
};

function play(challenge, { weight, broomY, turn }) {
  const match = setUpChallenge(challenge);
  match.deliver({ speed: weightToSpeed(weight), aimAngle: angleToBroom(broomY), turn });
  let touches = null;
  while (!match.step(false)) {
    const [contact] = match.world.contacts;
    if (contact) touches ??= contact.a === match.lastThrownId ? contact.b : contact.a;
  }
  return { solved: challenge.isSolved(match), touches, polished: match.lastThrow.polishedMetres > 1, points: match.result.points };
}

for (const [id, routes] of Object.entries(ONE_STONE_ROUTES)) {
  test(`${id}: two different routes, each forgiving a small miss`, () => {
    const challenge = findChallenge(id);
    for (const { name, touches, polished, ...shot } of routes) {
      const exact = play(challenge, shot);
      let solved = 0;
      for (const weight of [-0.015, 0, 0.015]) {
        for (const broomY of [-0.05, 0, 0.05]) {
          if (play(challenge, { ...shot, weight: shot.weight + weight, broomY: shot.broomY + broomY }).solved) solved++;
        }
      }
      console.log(`route ${id} / ${name}: red ${exact.points}, first touches ${exact.touches ?? 'nothing'}, ${solved} of 9 near throws solve it`);
      assert.ok(exact.solved);
      assert.equal(exact.touches, touches);
      if (polished !== undefined) assert.equal(exact.polished, polished);
      assert.ok(solved >= 6);
    }
  });
}

/** Plays Make Your Own Line through the session the page uses, gold's own planner answering. */
function playTwoStones(first, last) {
  const session = new Session(new Proxy({}, { get: () => () => {} }), 5);
  session.startChallenge('make-your-own-line');
  const opening = session.match.world.stones.map(({ id, x, y }) => ({ id, x, y }));
  const { delivery } = session;
  for (const { weight, broomY, turn, sweepFromX = Infinity } of [first, last]) {
    while (!session.canAim) session.update(0.05, true);
    delivery.setWeight(weight);
    delivery.aimAt(broomY);
    if (delivery.turn !== turn) delivery.flipTurn();
    session.deliver();
    while (session.isSliding) {
      session.sweepRequested = session.match.world.delivered.x > sweepFromX;
      session.update(1 / 60, false);
    }
    session.sweepRequested = false;
  }
  return { session, opening };
}

const describe = ({ result, world, lastThrownId }) => {
  const stone = world.stones.find((s) => s.id === lastThrownId);
  return { team: result.team, points: result.points, x: stone?.x, y: stone?.y };
};
const LANES = {
  upper: { first: { weight: 0.3, broomY: -1.2, turn: 1, sweepFromX: -20 }, last: { weight: 0.43, broomY: -1.35, turn: 1 } },
  lower: { first: { weight: 0.3, broomY: 1.1, turn: -1, sweepFromX: -20 }, last: { weight: 0.41, broomY: 1.35, turn: -1 } },
};

for (const [name, { first, last }] of Object.entries(LANES)) {
  test(`Make Your Own Line, ${name} lane: the unswept last stone scores on red’s own polish and not without it`, () => {
    let decidedByTheLane = 0;
    for (const [weight, broomY] of [[0, 0], [0.01, 0], [0, 0.08], [0, -0.08]]) {
      const { session } = playTwoStones(first, { ...last, weight: last.weight + weight, broomY: last.broomY + broomY });
      const thrown = session.match.world.stones.map((s) => s.id);
      assert.ok(thrown.some((id) => id.startsWith('yellow-e4')) || session.match.delivered === 8, 'gold really answered');
      const own = describe(session.match);
      assert.equal(session.challengeSolved, own.team === 'red');
      assert.ok(session.canCompare);
      const replay = (ice) => {
        session.throwAgain(ice);
        while (session.isSliding) session.update(1 / 60, false);
        return describe(session.match);
      };
      const fresh = replay('fresh');
      assert.deepEqual(replay('polished'), own, 'on the ice it ran on, the same throw does the same again');
      if (own.team === 'red' && fresh.team !== 'red') decidedByTheLane++;
      if (!weight && !broomY) {
        console.log(`lane ${name}: own (${own.x.toFixed(3)}, ${own.y.toFixed(3)}) ${own.team} ${own.points}; fresh (${fresh.x.toFixed(3)}, ${fresh.y.toFixed(3)}) ${fresh.team} ${fresh.points}`);
        assert.ok(Math.hypot(own.x - fresh.x, own.y - fresh.y) > 0.2);
        assert.equal(session.progress.count, 1, 'a comparison is never counted');
      }
    }
    assert.equal(decidedByTheLane, 4);
  });
}

test('a retry puts back the same stones on clean ice, and the same first stone meets the same reply', () => {
  const { first, last } = LANES.upper;
  const one = playTwoStones(first, last);
  const two = playTwoStones(first, last);
  assert.deepEqual(one.opening, two.opening);
  assert.deepEqual(describe(one.session.match), describe(two.session.match));
  one.session.startChallenge('make-your-own-line');
  const { match } = one.session;
  assert.deepEqual(match.world.stones.map(({ id, x, y }) => ({ id, x, y })), one.opening);
  assert.ok(match.world.ice.polish.every((p) => p === 0));
  assert.deepEqual([match.throwing, match.stonesLeft('red'), match.stonesLeft('yellow'), match.isFinalStone], ['red', 2, 1, false]);
  assert.equal(CHALLENGES.length, 6);
});
