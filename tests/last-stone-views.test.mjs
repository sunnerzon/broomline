// What the last-stone pictures claim, held against the real physics. node --test tests/last-stone-views.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { angleToBroom, weightToSpeed } from '../game/src/core/shot-solver.js';
import { STEP, createStone } from '../game/src/core/stone-physics.js';
import { SIDE_LINE, STONE_RADIUS } from '../game/src/core/sheet.js';
import { findChallenge, setUpChallenge } from '../game/src/play/challenges.js';
import { Match } from '../game/src/play/match.js';
import { Session } from '../game/src/play/session.js';
import { StonePaths } from '../game/src/play/stone-paths.js';
import { sweepOutlook } from '../game/src/play/sweep-outlook.js';
import { distanceWords, takeoutName } from '../game/src/ui/messages.js';
import { findTrack } from '../game/src/view/old-track.js';
import { RinkRenderer } from '../game/src/view/rink-renderer.js';

const shotFor = ({ weight, broomY, turn }) => ({ speed: weightToSpeed(weight), aimAngle: angleToBroom(broomY), turn });
const DRAW = { weight: 0.38, broomY: -1.5, turn: 1 };
const HIT = { weight: 0.88, broomY: -0.76, turn: 1 };

/** The last stone, swept from x -7 on, stopped where the cover picture is taken. */
function lastStoneAt(x, throwing = DRAW) {
  const match = Match.lastStone();
  const stone = match.deliver(shotFor(throwing));
  while (stone.x < x) match.step(stone.x > -7);
  return { match, stone };
}

test('both landings on the picture are where the stone really stops, swept or left, and what it counts', () => {
  for (const [way, sweeping] of [['swept', true], ['left', false]]) {
    const { match, stone } = lastStoneAt(-3.4);
    const before = JSON.stringify([match.score, match.world.stones, match.crew, match.world.ice.version]);
    const told = sweepOutlook(match);
    assert.equal(JSON.stringify([match.score, match.world.stones, match.crew, match.world.ice.version]), before, 'looking ahead changes nothing');
    assert.deepEqual(match.score, { red: 1, yellow: 2 });
    let outcome;
    while (!(outcome = match.step(sweeping)));
    console.log(`${way}: told (${told[way].x.toFixed(3)}, ${told[way].y.toFixed(3)}), stopped (${stone.x.toFixed(3)}, ${stone.y.toFixed(3)}), ${outcome.result.team} ${outcome.result.points}, ${match.score.red}:${match.score.yellow}`);
    assert.deepEqual([stone.x, stone.y], [told[way].x, told[way].y]);
    assert.deepEqual([outcome.result, match.score], [told[way].result, told[way].score]);
  }
});

test('two landings are told only while sweeping still decides a last stone', () => {
  const { match } = lastStoneAt(-3.4);
  match.end = 1;
  assert.equal(sweepOutlook(match), null, 'not in an earlier end');
  assert.equal(sweepOutlook(lastStoneAt(-8, { weight: 0.48, broomY: 0, turn: 1 }).match), null, 'not when it will meet a stone');
  assert.equal(sweepOutlook(lastStoneAt(-0.4, { ...DRAW, weight: 0.48 }).match), null, 'not when both ways count the same');
  const hit = lastStoneAt(-8, HIT).match;
  while (!hit.world.delivered.touched) hit.step(false);
  assert.equal(sweepOutlook(hit), null, 'not after a hit');
});

test('the side-by-side runs keep their own stones, distances, score and hammer', () => {
  const events = new Proxy({}, { get: () => () => {} });
  const session = new Session(events, 7);
  const play = () => { while (session.isSliding) session.slide(1); };
  session.startChallenge('read-the-ice');
  session.release(shotFor({ weight: 0.43, broomY: -1.4, turn: 1 }));
  play();
  assert.equal(session.bothRuns, null);
  session.throwAgain('fresh');
  const kept = JSON.stringify(session.comparison.runs.polished);
  play();
  const { polished, fresh } = session.bothRuns;
  assert.equal(JSON.stringify(polished), kept, 'the second throw leaves the first run alone');
  assert.deepEqual(polished.shot, fresh.shot);
  assert.deepEqual(
    [polished, fresh].map(({ result, score, hammer, winner }) => [result.team, result.points, score, hammer, winner]),
    [['red', 1, { red: 2, yellow: 2 }, 'yellow', null], ['yellow', 1, { red: 1, yellow: 3 }, 'red', 'yellow']],
  );
  for (const [name, run] of Object.entries({ polished, fresh })) {
    const last = run.stones.find((stone) => stone.id === run.thrownId);
    const end = run.path.at(-1);
    assert.ok(Math.hypot(end.x - last.x, end.y - last.y) < 0.05, 'the path leads to the stone');
    console.log(`${name}: red ${run.nearest.red.toFixed(2)} m, gold ${run.nearest.yellow.toFixed(2)} m`);
  }
  assert.ok(Math.max(...polished.ice.polish) > 0.2);
  assert.equal(Math.max(...fresh.ice.polish), 0);
});

test('a contact between stones already taken off the sheet is drawn as nothing, not an error', () => {
  const drawn = [];
  const renderer = { impacts: { add: (hit, line) => { drawn.push(line); return 1; } }, camera: { shake() {} } };
  const addImpact = (hit, stones) => RinkRenderer.prototype.addImpact.call(renderer, hit, stones);
  let contacts = 0;
  const session = new Session(new Proxy({}, {
    get: (_, name) => (name === 'stonesTouched'
      ? (hit) => { contacts++; addImpact(hit, session.match.world.stones); }
      : () => {}),
  }), 7);
  // Real play to the edge case: the thrown stone and a gold one meet and both cross the side line in one step.
  const edge = SIDE_LINE - STONE_RADIUS;
  session.match.world.stones = [createStone('gold', 'yellow', -1, edge - 1e-6)];
  session.release(shotFor(DRAW));
  Object.assign(session.match.world.delivered, { x: -1 - STONE_RADIUS * 2 - 0.004, y: edge - 0.003, vx: 1, vy: 0.6, spin: 0 });
  session.slide(STEP * 1.5);
  assert.equal(session.isSliding, false, 'the throw ended on that very step');
  assert.deepEqual([contacts, session.match.world.stones.length, drawn.length], [1, 0, 0]);
  const [a, b] = [createStone('a', 'red', 0, 0), createStone('b', 'yellow', 0, 0.29)];
  addImpact({ a: 'a', b: 'b' }, [a]);
  addImpact({ a: 'a', b: 'b' }, [b]);
  assert.equal(drawn.length, 0);
  addImpact({ a: 'a', b: 'b' }, [a, b]);
  assert.deepEqual(drawn, [Math.PI / 2], 'with both stones there the angle is theirs');
});

test('a double takeout is only called when two gold stones have really left play', () => {
  const match = setUpChallenge(findChallenge('double-for-the-win'));
  const thrown = match.deliver(shotFor({ weight: 0.72, broomY: 0.92, turn: -1 }));
  const paths = new StonePaths();
  const { stones } = match.world;
  let outcome;
  while (!outcome) {
    outcome = match.step(false);
    paths.note(stones, thrown, match.world.contacts);
  }
  const out = paths.struck.filter((run) => run.out).map((run) => run.id).sort();
  console.log(`double: ${outcome.result.team} ${outcome.result.points}, ${match.score.red}:${match.score.yellow}, out ${out.join(' ')}`);
  assert.deepEqual(out, ['yellow-shot', 'yellow-third']);
  assert.ok(out.every((id) => !match.world.stones.some((stone) => stone.id === id)));
  assert.equal(takeoutName(match), 'Double takeout');
  assert.deepEqual([outcome.result.team, outcome.result.points, match.score, match.winner], ['red', 3, { red: 4, yellow: 2 }, 'red']);
  assert.ok(paths.contacts.length >= 3);
  const draw = Match.lastStone();
  draw.deliver(shotFor(DRAW));
  while (!draw.step(false));
  assert.equal(takeoutName(draw), null, 'a draw removes nothing');
});

test('distances never look level unless they are', () => {
  assert.deepEqual(distanceWords({ red: 0.14, yellow: 0.58 }), { red: 'Red 0.14 m', yellow: 'Gold 0.58 m' });
  assert.deepEqual(distanceWords({ red: 0.5812, yellow: 0.5838 }), { red: 'Red 0.581 m', yellow: 'Gold 0.584 m' });
  assert.deepEqual(distanceWords({ red: 0.58, yellow: 0.58 }), { red: 'Red 0.58 m', yellow: 'Gold 0.58 m' });
  assert.deepEqual(distanceWords({ red: Infinity, yellow: Infinity }), { red: 'Red –', yellow: 'Gold –' });
});

test('an old track is named only where the ice really holds one', () => {
  assert.equal(findTrack(Match.lastStone().world.ice), null);
  const { ice } = setUpChallenge(findChallenge('read-the-ice')).world;
  const track = findTrack(ice);
  assert.ok(ice.at(track.x, track.top + 0.05) > 0.35);
  assert.ok(ice.at(track.x, track.top - 0.05) <= 0.35);
});

test('no source builds code from text', () => {
  const root = join(import.meta.dirname, '..');
  const sources = ['main.ts', ...['game', 'tests', 'tools'].flatMap((folder) => readdirSync(join(root, folder), { recursive: true }).map((path) => join(folder, path)))]
    .filter((path) => /\.(js|mjs|ts|html|sh)$/.test(path));
  assert.ok(sources.length > 40);
  const dynamic = /\bnew\s+Function\b|\beval\s*\(|\bset(?:Timeout|Interval)\s*\(\s*['"`]/;
  assert.deepEqual(sources.filter((path) => dynamic.test(readFileSync(join(root, path), 'utf8'))), []);
});
