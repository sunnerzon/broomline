// Call Your Contact: one throw, two routes, and a badge only for the player's own sweeping.
// node --test tests/call-your-contact.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { weightToSpeed, angleToBroom } from '../game/src/core/shot-solver.js';
import { STEP } from '../game/src/core/stone-physics.js';
import { ROUTES, placeAtGate } from '../game/src/play/call-your-contact.js';
import { Session } from '../game/src/play/session.js';
import { CALL_CUES, callResultCard } from '../game/src/ui/call-card.js';
import { sweptWords } from '../game/src/ui/messages.js';

const open = () => new Session(new Proxy({}, { get: () => () => {} }), 5);
const START = { direct: -25, wick: -4.7 };

/** Calls a route and sweeps it from `from` for so many steps, through the session's own sweep request. */
function play(session, route, { from = START[route], steps = 200, slow = false } = {}) {
  session.startCall(route, { slow });
  session.deliver();
  while (session.isSliding) {
    const { match } = session;
    session.sweepRequested = match.world.delivered.x >= from && match.lastThrow.sweep.steps < steps;
    session.slide(STEP);
  }
  session.sweepRequested = false;
  return session.callOutcome;
}

test('both routes are there on the real physics: another first stone, the same count', () => {
  const session = open();
  const direct = play(session, 'direct');
  const wick = play(session, 'wick');
  assert.deepEqual(direct.run.met, ['yellow-shot']);
  assert.deepEqual(wick.run.met, ['red-corner', 'yellow-shot', 'red-second']);
  for (const [name, { run, mastered }] of Object.entries({ direct, wick })) {
    assert.ok(mastered);
    assert.deepEqual([run.result.team, run.result.points, run.score, run.sweep.steps], ['red', 3, { red: 4, yellow: 2 }, 200]);
    const { x, y } = run.stones.find((stone) => stone.id === run.thrownId);
    console.log(`call ${name}: swept ${run.sweep.from.toFixed(3)} to ${run.sweep.to.toFixed(3)}, met ${run.met}, stopped (${x.toFixed(3)}, ${y.toFixed(3)})`);
  }
  assert.deepEqual(direct.run.shot, wick.run.shot);
  assert.equal(session.calls.count, 2);
  assert.ok(session.calls.bothRuns);
});

test('each route forgives a small difference in when and how long', () => {
  for (const [route, off] of [['direct', 0.6], ['wick', 0.4]]) {
    let made = 0;
    for (const dx of [-off, 0, off]) for (const steps of [175, 200, 225]) if (play(open(), route, { from: START[route] + dx, steps }).mastered) made++;
    console.log(`call ${route}: ${made} of 9 near sweeps make it`);
    assert.equal(made, 9);
  }
});

test('the wrong route, no sweep, a tap, too long a sweep and practice light nothing', () => {
  const session = open();
  const tries = [
    ['wick', { from: START.direct }, { contact: false }],
    ['direct', { from: START.wick }, { contact: false }],
    ['wick', { steps: 0 }, { contact: true, swept: false, counted: false }],
    ['direct', { steps: 0 }, { contact: false, swept: false }],
    ['wick', { steps: 10 }, { contact: true, swept: false, counted: true }],
    ['direct', { from: -28, steps: 500 }, { contact: false, counted: false }],
    ['wick', { slow: true }, { made: true, mastered: false }],
    ['direct', { slow: true }, { made: true, mastered: false }],
  ];
  for (const [route, how, wanted] of tries) {
    const outcome = play(session, route, how);
    for (const [fact, value] of Object.entries({ mastered: false, ...wanted })) assert.equal(outcome[fact], value, `${route} ${JSON.stringify(how)} ${fact}`);
  }
  assert.deepEqual([session.calls.count, session.progress.count, session.calls.bothRuns], [0, 0, null]);
  assert.deepEqual(session.calls.tries, { direct: { thrown: 3, made: 0, practised: 1 }, wick: { thrown: 3, made: 0, practised: 1 } });
});

test('one route again and again is one of two, and a later miss takes nothing away', () => {
  const session = open();
  for (let i = 0; i < 3; i++) play(session, 'direct');
  play(session, 'direct', { steps: 0 });
  assert.equal(session.calls.count, 1);
  assert.deepEqual(session.calls.tries.direct, { thrown: 4, made: 3, practised: 0 });
});

test('a throw the page repeats, and free play, never light a route', () => {
  const session = open();
  play(session, 'direct');
  assert.deepEqual([session.otherTime, session.canCompare], [null, false]);
  session.startChallenge('double-for-the-win');
  assert.deepEqual([session.call, session.delivery.locked], [null, false]);
  session.release({ speed: weightToSpeed(0.74), aimAngle: angleToBroom(0), turn: 1 });
  while (session.isSliding) {
    session.sweepRequested = session.match.world.delivered.x >= START.wick && session.match.lastThrow.sweep.steps < 200;
    session.slide(STEP);
  }
  assert.equal(session.progress.count, 1, 'free play still solves the challenge itself');
  session.sweepAgain(session.otherTime);
  while (session.isSliding) session.slide(1);
  assert.equal(session.calls.count, 1);
});

test('practice only slows the clock near the band; the same sweep gives the very same stones', () => {
  const session = open();
  const slow = play(session, 'wick', { slow: true });
  const full = play(session, 'wick');
  assert.deepEqual(slow.run.stones, full.run.stones);
  const rates = new Set();
  session.startCall('wick', { slow: true });
  session.deliver();
  while (session.isSliding) { rates.add(session.clockRate); session.slide(STEP); }
  assert.deepEqual([...rates], [1, 1 / 3]);
  session.startCall('wick');
  session.deliver();
  while (session.isSliding) { assert.equal(session.clockRate, 1); session.slide(STEP); }
});

test('the hints follow the stone past the band, and the result tells where the sweeping began', () => {
  for (const route of ['direct', 'wick']) {
    const session = open();
    session.startCall(route);
    session.deliver();
    const seen = [];
    while (session.isSliding && !session.paths.contacts.length) {
      const [title] = CALL_CUES(session);
      const words = title.replace(/ • .*/, '');
      if (seen.at(-1) !== words) seen.push(words);
      session.slide(STEP);
    }
    assert.deepEqual(seen, ['Wait', 'Get ready', 'Sweep now', 'Past suggested band']);
    const { from, to } = ROUTES[route].gate;
    assert.deepEqual([from - 1.51, from - 1.49, from, to, to + 0.01].map((x) => placeAtGate(route, x)), ['before', 'ready', 'inside', 'inside', 'past']);
  }
  for (const [from, words, mastered] of [[-5.1, 'before', true], [-4.5, 'in', true], [-3.9, 'past', true], [-3.4, 'past', false]]) {
    const session = open();
    const outcome = play(session, 'wick', { from });
    assert.match(callResultCard(outcome, session.calls).body, new RegExp(`begun ${words} the band`));
    assert.equal(outcome.mastered, mastered, `from ${from}: the band is advice, the stones decide`);
  }
});

test('the set throw cannot be moved, and the next stone is free again', () => {
  const { delivery } = (() => { const session = open(); session.startCall('wick'); return session; })();
  delivery.aimAt(1); delivery.setWeight(0.2); delivery.flipTurn();
  assert.deepEqual([delivery.weight, delivery.broomY, delivery.turn], [0.74, 0, 1]);
  delivery.reset();
  delivery.setWeight(0.2);
  assert.equal(delivery.weight, 0.2);
});

test('a stone that is done before it could be swept as long is told with both real times', () => {
  const session = open();
  session.startChallenge('double-for-the-win');
  session.release({ speed: weightToSpeed(0.74), aimAngle: angleToBroom(0), turn: 1 });
  while (session.isSliding) { session.sweepRequested = true; session.slide(STEP); }
  session.sweepAgain('late');
  while (session.isSliding) session.slide(1);
  const { early, late } = session.bothRuns;
  console.log(`call short throw: early ${early.sweep.steps} steps, late ${late.sweep.steps} steps`);
  assert.ok(late.sweep.steps < early.sweep.steps);
  const { same, text } = sweptWords({ early, late });
  assert.equal(same, false);
  assert.match(text, /early, .*late/);
  const never = { early, late: { ...late, sweep: { steps: 0, from: null, to: null } } };
  assert.match(sweptWords(never).text, /never swept late/);
});
