// Plays the real page with real mouse and keyboard input and reports what happened.
// Usage: node tests/play-in-browser.mjs <draw|takeout|miss|sweep-late|states|challenges|own-line|pictures|match> [screenshot directory]
// Playwright is a test-only dependency: ordinary Node module resolution finds the trusted, already
// installed official package by its fixed name, and no environment value of this script picks a program
// to load. It is never part of the running game or of what main.ts hands in.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const gameRoot = join(import.meta.dirname, '..', 'game');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const OPENING_SHOTS = {
  draw: { weight: 0.48, broomY: -1.55, turn: 1 },
  takeout: { weight: 0.82, broomY: 0.16, turn: 1 },
  miss: { weight: 0.48, broomY: 0, turn: 1 },
  'sweep-late': { weight: 0.31, broomY: -1.4, turn: 1, sweepFrom: -13 },
};
const COVER_SHOT = { weight: 0.36, broomY: -1.5, turn: 1, sweepFrom: -9, pictureAt: -1.75 };

const [scenario = 'draw', shotsDirectory = null] = process.argv.slice(2);
const server = createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://game').pathname));
  try {
    const body = await readFile(join(gameRoot, path === '/' ? 'index.html' : path));
    response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/html' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(0, '127.0.0.1');
await new Promise((ready) => server.once('listening', ready));
const origin = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
// Lets a test stop the page between two frames, to photograph exactly the one it is waiting for.
await page.addInitScript(() => {
  const next = globalThis.requestAnimationFrame.bind(globalThis);
  globalThis.requestAnimationFrame = (draw) => next(function tick(now) {
    if (globalThis.holdWhen?.()) { globalThis.held = true; next(tick); } else draw(now);
  });
});
const problems = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(String(e)));
page.on('requestfailed', (r) => problems.push(`failed ${r.url()}`));
page.on('request', (r) => { if (!r.url().startsWith(origin) && !r.url().startsWith('data:')) problems.push(`outside request ${r.url()}`); });

const read = (expression) => page.evaluate(expression);
const until = (expression, timeout = 60000) => page.waitForFunction(expression, null, { timeout, polling: 30 });
const shoot = async (name) => { if (shotsDirectory) await page.screenshot({ path: join(shotsDirectory, `${name}.jpg`), type: 'jpeg', quality: 88 }); };

/** Sets broom, turn and weight with the mouse, then lets go. */
async function throwStone({ weight, broomY, turn }, name = 'aiming') {
  const start = { x: 1000, y: await read(`broomline.renderer.camera.toScreen(0, ${broomY}).y`) };
  await page.keyboard.press(turn > 0 ? 'KeyE' : 'KeyQ');
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - weight * 230, start.y, { steps: 4 });
  await page.mouse.move(start.x - weight * 460, start.y, { steps: 4 });
  await shoot(name);
  await page.mouse.up();
}

const matchFacts = () => read(`(() => { const m = broomline.session.match; return { phase: m.phase, score: m.score, end: m.end, hammer: m.hammer, result: m.result, winner: m.winner, line: m.lineScore }; })()`);

async function playOpening(name) {
  const { sweepFrom, ...shot } = OPENING_SHOTS[name];
  await throwStone(shot);
  if (sweepFrom) {
    await until(`broomline.session.match.world.delivered?.x > ${sweepFrom}`);
    await page.keyboard.down('Space');
  }
  await until('!broomline.session.isSliding || broomline.session.match.world.delivered?.x > -5.2');
  await shoot('sliding');
  await until('!broomline.session.isSliding || broomline.session.match.world.delivered?.x > -3.7');
  await shoot('past-the-guard');
  await until('!broomline.session.isSliding');
  await page.keyboard.up('Space');
  await page.waitForTimeout(900);
  await shoot('counted');
  await until("document.getElementById('card').open");
  await shoot('report');
  const facts = await matchFacts();
  await checkOpeningResult(name, facts);
  console.log(name, JSON.stringify({ result: facts.result, score: facts.score, winner: facts.winner }));
  return facts;
}

/** What each opening shot must lead to, on the scoreboard and on the card as well as in the match. */
async function checkOpeningResult(name, facts) {
  const title = await page.locator('#card h1').textContent();
  const bigScore = await page.locator('#big-score').textContent();
  assert.equal(bigScore, `${facts.score.red}:${facts.score.yellow}`);
  if (name === 'takeout') {
    assert.deepEqual([facts.score, facts.winner, title], [{ red: 3, yellow: 2 }, 'red', 'You win']);
  } else if (name === 'miss') {
    assert.deepEqual([facts.winner, title], ['yellow', 'Gold wins']);
  } else {
    assert.deepEqual([facts.score, facts.winner, title], [{ red: 2, yellow: 2 }, null, 'Red scores 1']);
    assert.match(await page.locator('#card .hammer-line').textContent(), /Gold takes hammer/);
  }
}

/** A tie must really lead on: the extra end starts with Gold holding the hammer. */
async function checkExtraEnd() {
  await leaveAndReturn();
  await page.getByRole('button', { name: 'Play the extra end' }).click();
  await page.waitForTimeout(200);
  const facts = await matchFacts();
  assert.deepEqual([facts.end, facts.hammer, facts.score, facts.phase], [5, 'yellow', { red: 2, yellow: 2 }, 'ready']);
  assert.equal(await page.locator('#end-label').textContent(), 'Extra end 1');
  await shoot('extra-end');
  console.log('extra end begins, Gold has the hammer');
}

/** Every state of the sweeping controls, reached by holding and letting go. */
async function playSweepStates() {
  const crew = () => read('({ working: broomline.session.match.crew.working, energy: broomline.session.match.crew.energy, hint: document.getElementById("sweep-hint").textContent, name: document.getElementById("energy-name").textContent })');
  assert.equal(await page.locator('#sweep-button').isDisabled(), true);
  await throwStone({ weight: 0.2, broomY: -1.2, turn: 1 });
  await until("broomline.session.sweepState === 'ready'");
  const button = await page.locator('#sweep-button').boundingBox();
  const centre = [button.x + button.width / 2, button.y + button.height / 2];
  await page.mouse.move(...centre);
  await page.mouse.down();
  await page.waitForTimeout(400);
  assert.equal((await crew()).working, true, 'button held');
  await page.mouse.up();
  await page.waitForTimeout(120);
  assert.equal((await crew()).working, false, 'button let go');
  await page.keyboard.down('Space');
  await page.waitForTimeout(200);
  assert.equal((await crew()).working, true, 'Space held');
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  await page.waitForTimeout(120);
  assert.equal((await crew()).working, false, 'window left');
  await page.keyboard.up('Space');
  await page.keyboard.down('Space');
  await until('broomline.session.match.crew.energy < 0.18');
  await page.waitForTimeout(40);
  assert.equal((await crew()).name, 'Low energy');
  await shoot('low-energy');
  await until('broomline.session.match.crew.spent');
  await page.waitForTimeout(250);
  const spent = await crew();
  assert.deepEqual([spent.working, spent.energy, spent.hint], [false, 0, 'No energy']);
  await shoot('spent');
  await page.keyboard.up('Space');
  await until("document.getElementById('card').open");
  await page.keyboard.press('KeyM');
  await page.waitForTimeout(60);
  assert.equal(await page.locator('#sound-name').textContent(), 'Sound off');
  await page.getByRole('button', { name: 'Try the last stone again' }).click();
  await page.waitForTimeout(100);
  const again = await matchFacts();
  assert.deepEqual([again.score, again.end, again.phase], [{ red: 1, yellow: 2 }, 4, 'ready']);
  console.log('sweep button, Space, blur, low, spent, sound and restart behave');
}

/** Fails, retries and solves the three challenges, checking the list after each. */
async function playChallenges() {
  const list = () => page.evaluate(() => [...document.querySelectorAll('[data-challenge] em')].map((e) => e.textContent));
  const heading = () => page.locator('#card h1').textContent();
  const playOne = async (shot, name) => {
    await page.waitForTimeout(500);
    await throwStone(shot, `${name}-aim`);
    await until("broomline.session.match.result !== null");
    await page.waitForTimeout(900);
    await shoot(`${name}-counted`);
    await until("document.getElementById('card').open");
    await shoot(`${name}-result`);
    return heading();
  };
  await page.getByRole('button', { name: /^Challenges/ }).click();
  assert.deepEqual(await list(), ['Selected', 'Not completed', 'Not completed', 'Not completed']);
  await page.getByRole('button', { name: 'Play selected challenge' }).click();
  assert.equal(await playOne(OPENING_SHOTS.takeout, 'guard-two-points'), 'Not this time');
  await page.getByRole('button', { name: 'Try again' }).click();
  assert.equal(await playOne(OPENING_SHOTS.draw, 'guard'), 'Solved');
  await page.getByRole('button', { name: 'All challenges' }).click();
  assert.deepEqual(await list(), ['Complete', 'Selected', 'Not completed', 'Not completed']);
  assert.match(await page.locator('.picker-head strong').textContent(), /^1 of 4/);
  await page.waitForTimeout(700);
  await shoot('picker');
  await page.keyboard.press('ArrowDown');
  assert.deepEqual(await list(), ['Complete', 'Not completed', 'Selected', 'Not completed']);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  assert.equal(await playOne({ weight: 0.43, broomY: -1.4, turn: 1 }, 'read'), 'Solved');
  assert.equal(await compareOnFreshIce('read-fresh'), 'The ice decided');
  await page.getByRole('button', { name: 'Next challenge' }).click();
  assert.equal(await playOne({ weight: 0.74, broomY: 1.33, turn: -1 }, 'double'), 'Solved');
  assert.equal(await page.getByRole('button', { name: 'Same throw' }).count(), 0);
  await page.getByRole('button', { name: 'All challenges' }).click();
  assert.deepEqual(await list(), ['Complete', 'Complete', 'Complete', 'Selected']);
  await page.getByRole('button', { name: 'Quick match' }).click();
  await page.waitForTimeout(200);
  const facts = await matchFacts();
  assert.deepEqual([facts.end, facts.score, await read('broomline.session.challenge')], [1, { red: 0, yellow: 0 }, null]);
  console.log('challenges: two points refused, retry, three solved, fresh-ice comparison, progress and return to a match');
}

/** The result card's own button: the same throw again, on ice without polish. */
async function compareOnFreshIce(name) {
  const polished = await matchFacts();
  await page.getByRole('button', { name: 'Same throw' }).click();
  await page.waitForTimeout(150);
  assert.match(await page.locator('#phase-label').textContent(), /^Same throw/);
  await until("broomline.session.match.result !== null");
  await page.waitForTimeout(900);
  await shoot(`${name}-counted`);
  await until("document.getElementById('card').open");
  await shoot(`${name}-card`);
  const fresh = await matchFacts();
  console.log(name, JSON.stringify({ polished: polished.result, fresh: fresh.result }));
  assert.equal(polished.result.team, 'red');
  assert.equal(fresh.result.team, 'yellow');
  return page.locator('#card h1').textContent();
}

/** Make Your Own Line: red sweeps a lane, gold answers, the last stone is not swept at all. */
async function playOwnLine() {
  await page.getByRole('button', { name: /^Challenges/ }).click();
  await page.locator('[data-challenge="make-your-own-line"]').click();
  await page.waitForTimeout(600);
  await shoot('own-picker');
  await page.getByRole('button', { name: 'Play selected challenge' }).click();
  const lanes = [
    { first: { weight: 0.3, broomY: -1.2, turn: 1 }, last: { weight: 0.43, broomY: -1.35, turn: 1 } },
    { first: { weight: 0.3, broomY: 1.1, turn: -1 }, last: { weight: 0.41, broomY: 1.35, turn: -1 } },
  ];
  for (const [index, { first, last }] of lanes.entries()) {
    const start = await read('JSON.stringify([broomline.session.match.world.stones.map((s) => [s.id, s.x, s.y]), Math.max(...broomline.session.match.world.ice.polish)])');
    if (index === 0) globalThis.firstStart = start;
    assert.equal(start, globalThis.firstStart, 'a retry starts from the same stones and ice');
    await page.waitForTimeout(500);
    assert.match(await page.locator('#phase-label').textContent(), /^Stone 1 of 2/);
    await throwStone(first, `own-${index}-first`);
    await until('broomline.session.match.world.delivered?.x > -20');
    await page.keyboard.down('Space');
    await until('broomline.session.match.world.delivered?.x > -4 || !broomline.session.isSliding');
    await shoot(`own-${index}-sweeping`);
    await until('!broomline.session.isSliding');
    await page.keyboard.up('Space');
    await until('broomline.session.canAim');
    await page.waitForTimeout(1200);
    assert.match(await page.locator('#phase-label').textContent(), /^Stone 2 of 2/);
    await throwStone(last, `own-${index}-last`);
    await until('broomline.session.match.world.delivered?.x > -4.2 || !broomline.session.isSliding');
    await shoot(`own-${index}-running`);
    await until("document.getElementById('card').open");
    await shoot(`own-${index}-result`);
    assert.equal(await page.locator('#card h1').textContent(), 'Solved');
    assert.equal(await compareOnFreshIce(`own-${index}-fresh`), 'The ice decided');
    if (index === 0) await page.getByRole('button', { name: 'Try again' }).click();
  }
  console.log('own line: both lanes solved by hand, both lost on fresh ice, retry starts clean');
}

/** Photographs the first frame on which `condition` holds, as it was drawn, then lets the game run on. */
async function shootFrame(name, condition) {
  await page.evaluate((test) => { globalThis.held = false; globalThis.holdWhen = new Function(`return ${test}`); }, condition);
  await until('held === true');
  await shoot(name);
  await page.evaluate(() => { globalThis.holdWhen = null; });
}

/** The four pictures in screenshots/, each a frame of a real shot played by mouse and keyboard. */
async function takePictures() {
  const delivered = 'broomline.session.match.world.delivered';
  await throwStone(COVER_SHOT);
  await until(`${delivered}?.x > ${COVER_SHOT.sweepFrom}`);
  await page.keyboard.down('Space');
  await shootFrame('1-sweeping-the-last-stone', `${delivered}?.x > ${COVER_SHOT.pictureAt}`);
  await page.keyboard.up('Space');
  await until("document.getElementById('card').open");

  await openChallenge('read-the-ice');
  await throwStone({ weight: 0.43, broomY: -1.4, turn: 1 });
  await until("document.getElementById('card').open");
  const settled = "broomline.session.match.result && broomline.renderer.camera.zoom > 1.159 && !document.getElementById('card').open && broomline.renderer.camera.centreX === broomline.renderer.camera.target().x";
  for (const [ice, name] of [['fresh', '3-same-throw-fresh-ice'], ['polished', '2-same-throw-polished-ice']]) {
    await page.getByRole('button', { name: `Same throw, ${ice} ice` }).click();
    await shootFrame(name, settled);
    const { result, score } = await matchFacts();
    console.log(name, JSON.stringify({ score, team: result.team, points: result.points, hammer: await page.locator('#hammer-name').textContent(), measured: await page.locator('#result-banner em').textContent() }));
    await until("document.getElementById('card').open");
  }

  await openChallenge('double-for-the-win');
  await throwStone({ weight: 0.77, broomY: 0.01, turn: 1 });
  await shootFrame('4-double-for-the-win', 'broomline.renderer.impacts.chips.some((chip) => chip.age > 0.17)');
  await until("document.getElementById('card').open");
  console.log('4-double-for-the-win', JSON.stringify((await matchFacts()).result));
}

async function openChallenge(id) {
  await page.evaluate(() => { globalThis.holdWhen = null; });
  const toList = page.getByRole('button', { name: /^(Tactical challenges|Challenges|All challenges)/ }).first();
  await toList.click();
  await page.locator(`[data-challenge="${id}"]`).click();
  await page.getByRole('button', { name: 'Play selected challenge' }).click();
  await page.waitForTimeout(900);
}

/** Leaves a tied opening for the challenges and comes back to its extra end. */
async function leaveAndReturn() {
  await page.getByRole('button', { name: 'Tactical challenges' }).click();
  await page.getByRole('button', { name: 'Back to the match' }).click();
  assert.equal(await page.locator('#card h1').textContent(), 'Red scores 1');
}

/** Plays Red with the rival's own planner for advice, but through the mouse and Space. */
async function playMatch() {
  await playOpening('miss');
  await page.getByRole('button', { name: 'Quick match' }).click();
  await page.keyboard.down('KeyF');
  await page.evaluate(async () => {
    globalThis.advisor = await import('./src/play/skip-ai.js');
    globalThis.solver = await import('./src/core/shot-solver.js');
    globalThis.advice = null;
  });
  let sweeping = false;
  let seenGoldSweep = false;
  for (;;) {
    const state = await read(`({ aim: broomline.session.canAim, phase: broomline.session.match.phase, state: broomline.session.sweepState,
      stoneX: broomline.session.match.world.delivered?.x ?? -99, stones: broomline.session.match.world.stones.length, panel: document.getElementById('card').open,
      sweep: broomline.session.isSliding && broomline.session.slidingTeam === 'red' && advice !== null
        && advisor.rivalWantsSweep(broomline.session.match.world.ice, broomline.session.match.world.delivered, advice) })`);
    if (state.sweep !== sweeping) {
      sweeping = state.sweep;
      await page.keyboard[sweeping ? 'down' : 'up']('Space');
    }
    if (!seenGoldSweep && state.state === 'rival-sweeping' && state.stoneX > -14 && state.stones > 2) {
      seenGoldSweep = true;
      await shoot('gold-sweeping');
      assert.equal(await page.locator('#sweep-button').isDisabled(), true);
      assert.equal(await page.locator('#sweep-hint').textContent(), 'Opponent turn');
    }
    if (state.panel) {
      const facts = await matchFacts();
      const last = facts.line.at(-1);
      console.log(`end ${last.end} hammer ${last.hammer} -> ${last.team ?? 'blank'} ${last.points}, score ${facts.score.red}-${facts.score.yellow}`);
      await shoot(`end-${last.end}`);
      if (facts.phase === 'finished') return;
      await page.keyboard.press('Enter');
      const next = await matchFacts();
      const expected = last.team === null ? last.hammer : last.team === 'red' ? 'yellow' : 'red';
      if (next.hammer !== expected) problems.push(`hammer went to ${next.hammer}, expected ${expected}`);
    } else if (state.aim) {
      const shot = await read(`(() => { const s = broomline.session; const run = advisor.planShot(s.match, s.random, advisor.SKILL.player);
        let step; do step = run.next(); while (!step.done); advice = step.value;
        return { weight: solver.weightForSpeed(advice.shot.speed), broomY: advice.broomY, turn: advice.turn }; })()`);
      await throwStone(shot);
    } else {
      await page.waitForTimeout(40);
    }
  }
}

try {
  await page.goto(`${origin}/?seed=${process.env.SEED ?? 7}`);
  await until("document.getElementById('card').open");
  await shoot('opening');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  if (scenario === 'match') await playMatch();
  else if (scenario === 'pictures') await takePictures();
  else if (scenario === 'states') await playSweepStates();
  else if (scenario === 'challenges' || scenario === 'own-line') {
    await page.keyboard.down('KeyF'); // past the opening, straight to the list
    await playOpening('miss');
    await page.keyboard.up('KeyF');
    await (scenario === 'challenges' ? playChallenges() : playOwnLine());
  } else {
    await playOpening(scenario);
    if (scenario === 'draw' || scenario === 'sweep-late') await checkExtraEnd();
  }
} catch (error) {
  problems.push(String(error));
  await shoot('failure');
}
console.log(problems.length ? `PROBLEMS\n${[...new Set(problems)].join('\n')}` : 'no console errors, no outside requests');
await browser.close();
server.close();
process.exitCode = problems.length ? 1 : 0;
