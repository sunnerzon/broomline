// Plays the real page with real mouse and keyboard input and reports what happened.
// Usage: node tests/play-in-browser.mjs <draw|takeout|miss|sweep-late|states|challenges|own-line|lane-trap|hammer-one|hammer-blank|old-track|picture-compare|picture-double|timing|timing-late|calls|call-direct|call-wick|match> [screenshot directory]
// Playwright is a test-only dependency: ordinary Node module resolution finds the trusted, already
// installed official package by its fixed name, and no environment value of this script picks a program
// to load. It is never part of the running game or of what main.ts hands in.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { serveGame } from './serve-game.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const OPENING_SHOTS = {
  draw: { weight: 0.48, broomY: -1.55, turn: 1 },
  takeout: { weight: 0.82, broomY: 0.16, turn: 1 },
  miss: { weight: 0.48, broomY: 0, turn: 1 },
  'sweep-late': { weight: 0.31, broomY: -1.4, turn: 1, sweepFrom: -13 },
};
const OLD_TRACK_SHOT = { weight: 0.37, broomY: -1.5, turn: 1, sweepFrom: -5.5, pictureAt: -3.6 };
const TIMING_SHOT = { weight: 0.74, broomY: 0, turn: 1, sweepSteps: 500, starts: { early: -28, late: -16 } };
const DOUBLE_SHOT = { weight: 0.72, broomY: 0.92, turn: -1 };

const [scenario = 'draw', shotsDirectory = null] = process.argv.slice(2);
const game = await serveGame();
const { origin } = game;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
// Lets a test stop the page between two frames, to photograph exactly the one it is waiting for.
// The moments worth stopping for are these fixed functions; a test only names one and gives its number.
await page.addInitScript(() => {
  globalThis.moments = {
    stonePast: (x) => globalThis.broomline.session.match.world.delivered?.x > x,
    answeredFor: (sheetSeconds) => {
      const { replay } = globalThis.broomline;
      if (!replay?.isLast || !replay.paths.contacts.length) return false;
      globalThis.hitAt ??= replay.steps;
      return (replay.steps - globalThis.hitAt) / 100 >= sheetSeconds;
    },
    counted: () => {
      const { session, renderer: { camera } } = globalThis.broomline;
      const { x, zoom } = camera.target();
      return Boolean(session.match.result) && !document.getElementById('result-banner').hidden && camera.zoom === zoom && camera.centreX === x;
    },
  };
  const next = globalThis.requestAnimationFrame.bind(globalThis);
  globalThis.requestAnimationFrame = (draw) => next(function tick(now) {
    if (globalThis.holdWhen?.()) { globalThis.held = true; next(tick); } else draw(now);
  });
});
page.setDefaultTimeout(10000); // a button that is not there should fail soon
const problems = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(String(e)));
page.on('requestfailed', (r) => problems.push(`failed ${r.url()}`));
page.on('request', (r) => { if (!r.url().startsWith(origin) && !r.url().startsWith('data:')) problems.push(`outside request ${r.url()}`); });

const read = (expression) => page.evaluate(expression);
const until = (expression, timeout = 60000) => page.waitForFunction(expression, null, { timeout, polling: 30 });
const shoot = async (name, quality = 86) => { if (shotsDirectory) await page.screenshot({ path: join(shotsDirectory, `${name}.jpg`), type: 'jpeg', quality }); };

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
  assert.equal(await page.locator('#end-label').textContent(), 'Extra 1');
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

/** The window of the board shows the chosen challenge itself: every stone of the match, whole and clear of the lettering. */
async function checkPreview() {
  await until('broomline.renderer.camera.zoom === broomline.renderer.camera.target().zoom && broomline.renderer.camera.centreX === broomline.renderer.camera.target().x');
  const { frame, stones, width, title, name } = await read(`(() => { const { session, renderer: { camera } } = broomline;
    const { left, right, top, bottom, width } = document.querySelector('.preview').getBoundingClientRect();
    const edge = (selector, side) => document.querySelector(selector).getBoundingClientRect()[side];
    return { frame: { left, right, top: edge('.preview p', 'bottom'), bottom: edge('#card .primary', 'top') }, width: width / innerWidth, title: document.querySelector('.preview b').textContent, name: session.challenge.name,
      stones: session.match.world.stones.map((s) => ({ ...camera.toScreen(s.x, s.y), r: 0.15 * camera.scale })) }; })()`);
  assert.equal(title, name);
  assert.ok(width > 0.55, `the ice takes ${width} of the page`);
  for (const { x, y, r } of stones) assert.ok(x - r > frame.left && x + r < frame.right && y - r > frame.top && y + r < frame.bottom, `a stone at ${x}, ${y} lies outside the window`);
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
  assert.deepEqual(await list(), ['Selected', 'Not completed', 'Not completed', 'Not completed', 'Not completed', 'Not completed']);
  for (let i = 0; i < 6; i++) {
    await checkPreview();
    await page.keyboard.press('ArrowDown');
  }
  await page.getByRole('button', { name: 'Play selected challenge' }).click();
  assert.equal(await playOne(OPENING_SHOTS.takeout, 'guard-two-points'), 'Not this time');
  await page.getByRole('button', { name: 'Try again' }).click();
  assert.equal(await playOne(OPENING_SHOTS.draw, 'guard'), 'Solved');
  await page.getByRole('button', { name: 'All challenges' }).click();
  assert.deepEqual(await list(), ['Complete', 'Selected', 'Not completed', 'Not completed', 'Not completed', 'Not completed']);
  assert.match(await page.locator('.picker-head strong').textContent(), /^1 of 6/);
  await page.waitForTimeout(700);
  await shoot('picker');
  await page.keyboard.press('ArrowDown');
  assert.deepEqual(await list(), ['Complete', 'Not completed', 'Selected', 'Not completed', 'Not completed', 'Not completed']);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  assert.equal(await playOne({ weight: 0.43, broomY: -1.4, turn: 1 }, 'read'), 'Solved');
  assert.equal(await compareOnFreshIce('read-fresh'), 'The ice decided');
  await openSideBySide('read-side-by-side');
  await page.getByRole('button', { name: 'Next challenge' }).click();
  assert.equal(await playOne({ weight: 0.74, broomY: 1.33, turn: -1 }, 'double'), 'Solved');
  assert.equal(await page.getByRole('button', { name: 'Same throw' }).count(), 0);
  await page.getByRole('button', { name: 'All challenges' }).click();
  assert.deepEqual(await list(), ['Complete', 'Complete', 'Complete', 'Selected', 'Not completed', 'Not completed']);
  assert.equal(await page.locator('.picker-head strong').textContent(), '3 of 6 complete');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  assert.deepEqual(await list(), ['Complete', 'Complete', 'Complete', 'Not completed', 'Not completed', 'Selected']);
  await checkPreview();
  await page.mouse.move(640, 30); // off every button
  await shoot('4-tactical-challenges');
  await page.getByRole('button', { name: 'Quick 4×4' }).click();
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

/** Lane Trap from the list to the count: swept, gold comes down the lane and is answered; not swept, it has no lane to take. */
async function playLaneTrap() {
  await page.getByRole('button', { name: /^Challenges/ }).click();
  await page.locator('[data-challenge="lane-trap"]').click();
  await checkPreview();
  await shoot('trap-picker');
  await page.getByRole('button', { name: 'Play selected challenge' }).click();
  for (const swept of [true, false]) {
    await page.waitForTimeout(600);
    assert.match(await page.locator('#phase-label').textContent(), /^Stone 1 of 2/);
    await cueFits();
    await throwStone({ weight: 0.3, broomY: -1.05, turn: 1 }, `trap-${swept}-first`);
    if (swept) {
      // The page waits for the key: begun 10 cm further on, between 15.92 and 15.82 m, the same answer leaves gold 2.
      await page.evaluate(() => { globalThis.holdWhen = () => globalThis.broomline.session.match.world.delivered?.x > -16.2; });
      await until('globalThis.held');
      const from = await read('broomline.session.match.world.delivered.x');
      assert.ok(from < -16, `swept from ${from}`);
      await page.keyboard.down('Space');
      await page.evaluate(() => { globalThis.holdWhen = null; globalThis.held = false; });
    }
    await until('!broomline.session.isSliding');
    await page.keyboard.up('Space');
    await until("broomline.session.isSliding && broomline.session.slidingTeam === 'yellow'");
    const call = await read('({ kind: broomline.session.plan.kind, turn: broomline.session.plan.turn, x: broomline.session.plan.x, y: broomline.session.plan.y })');
    await until('broomline.session.match.world.delivered?.x > -5 || !broomline.session.isSliding');
    await shoot(`trap-${swept}-gold`);
    await until('broomline.session.canAim');
    await page.waitForTimeout(1200);
    const gold = await read("broomline.session.match.throws.at(-1)");
    const told = await page.locator('#cue-text').textContent();
    assert.match(told, swept ? new RegExp(`^Gold used ${gold.polishedMetres.toFixed(1)} m of your lane\\. Now score ≥1`) : /^Gold used only 0.0 m of your lane: no trap/);
    await cueFits();
    await throwStone(swept ? { weight: 0.6, broomY: -1.05, turn: 1 } : { weight: 0.45, broomY: -1.5, turn: 1 }, `trap-${swept}-last`);
    await until("document.getElementById('card').open");
    await shoot(`trap-${swept}-result`);
    const { result } = await matchFacts();
    const title = await page.locator('#card h1').textContent();
    console.log(`lane trap, ${swept ? 'swept' : 'not swept'}: gold ${JSON.stringify(call)}, ${gold.polishedMetres.toFixed(1)} m on the lane, end ${result.team} ${result.points}: ${title}`);
    assert.equal(title, swept ? 'Solved' : 'Not this time');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.conditions li')].map((li) => li.className)), swept ? ['met', 'met'] : ['missed', 'met']);
    if (!swept) {
      assert.equal(await page.getByRole('button', { name: 'See your three stones again' }).count(), 0, 'no lane was used: nothing to tell');
      continue;
    }
    await tellTrapAgain(gold.polishedMetres);
    await page.getByRole('button', { name: 'Try again' }).click();
  }
}

/** The goal line under the ice must be readable to its end, not cut off. */
async function cueFits() {
  assert.ok(await page.locator('#cue-text').evaluate((line) => line.scrollWidth <= line.clientWidth), 'the line under the ice is cut off');
}

/** The replay of the trap just played: it must end on the very stones of the match. Photographed just after red's stone has hit. */
async function tellTrapAgain(metres) {
  const real = await read('JSON.stringify(broomline.session.match.world.stones.map(({ id, x, y }) => [id, x, y]))');
  await page.getByRole('button', { name: 'See your three stones again' }).click();
  await page.mouse.move(640, 30);
  await page.evaluate((after) => { globalThis.holdWhen = () => globalThis.moments.answeredFor(after); }, Number(process.env.AFTER ?? 0.2));
  await page.waitForFunction(() => globalThis.held, null, { timeout: 40000, polling: 30 });
  await shoot('1-lane-trap');
  await page.evaluate(() => { globalThis.holdWhen = null; globalThis.held = false; });
  await until('broomline.replay.isOver');
  assert.equal(await read('JSON.stringify(broomline.replay.world.stones.filter((s) => s.inPlay).map(({ id, x, y }) => [id, x, y]))'), real, 'the replay ends where the match ended');
  await page.waitForTimeout(700);
  await shoot('trap-told');
  const { score, result } = await matchFacts();
  console.log(`replay ends on the same stones; gold ${metres.toFixed(1)} m on the lane, ${result.team} ${result.points}, ${score.red}:${score.yellow}`);
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#card h1').textContent(), 'Solved');
}

const HAMMER_CHOICES = {
  'hammer-one': { shot: { weight: 0.58, broomY: 1.05, turn: -1 }, expected: ['red', 1, { red: 3, yellow: 1 }, 'yellow'] },
  'hammer-blank': { shot: { weight: 0.88, broomY: -0.45, turn: 1 }, expected: [null, 0, { red: 2, yellow: 1 }, 'red'] },
};

/** One or the Hammer: a point or a blank end by mouse, then the final end played on to a real finish. */
async function playForTheHammer() {
  const { shot, expected } = HAMMER_CHOICES[scenario];
  await openHammer();
  await page.waitForTimeout(600);
  assert.equal(await page.locator('#big-score').textContent(), '2:1');
  assert.equal(await page.locator('#decision').isVisible(), true);
  await shoot(`${scenario}-choice`);
  await throwStone(shot, `${scenario}-aim`);
  await until('broomline.session.match.result !== null');
  await page.waitForTimeout(900);
  await shoot(`${scenario}-counted`);
  await until("document.getElementById('card').open");
  await shoot(`${scenario}-card`);
  const { result, score } = await matchFacts();
  assert.deepEqual([result.team, result.points, score, await read('broomline.session.match.hammerNext')], expected);
  assert.equal(await read('broomline.session.progress.count'), 0, 'nothing is won before the final end');
  await page.getByRole('button', { name: 'Play the final end' }).click();
  assert.equal(await read('broomline.session.match.hammer'), expected[3]);
  await page.waitForTimeout(200);
  assert.equal(await page.locator('#decision').isVisible(), false);
  await playOn();
  await shoot(`${scenario}-finish`);
  const { line, winner, score: final } = await matchFacts();
  assert.equal(await page.locator('#card h1').textContent(), winner === 'red' ? 'Solved' : 'Not this time');
  assert.equal(await read('broomline.session.progress.count'), winner === 'red' ? 1 : 0);
  console.log(`${scenario}: ${JSON.stringify(line.slice(2))} -> ${winner} ${final.red}:${final.yellow}`);
  await page.getByRole('button', { name: 'Try again' }).click();
  const again = await matchFacts();
  assert.deepEqual([again.end, again.score, again.phase], [3, { red: 2, yellow: 1 }, 'ready']);
}

async function openHammer() {
  await page.getByRole('button', { name: /^Challenges/ }).click();
  await page.locator('[data-challenge="one-or-the-hammer"]').click();
  await page.waitForTimeout(600);
  await shoot('hammer-picker');
  await page.getByRole('button', { name: 'Play selected challenge' }).click();
}

/**
 * Photographs the first frame on which the named moment has come, as it was drawn, reads
 * `expression` from that same frame, then lets the game run on.
 */
async function shootFrame(name, moment, number, expression = 'null') {
  await page.evaluate(([wanted, value]) => { globalThis.held = false; globalThis.holdWhen = () => globalThis.moments[wanted](value); }, [moment, number]);
  await until('held === true');
  await shoot(name);
  const seen = await read(expression);
  await page.evaluate(() => { globalThis.holdWhen = null; });
  return seen;
}

/** The pictures in screenshots/, each a frame of a real shot played by mouse and keyboard. */
const PICTURES = { 'old-track': checkOldTrack, 'picture-compare': takeComparison, 'picture-double': takeDouble, timing: () => compareTiming('early'), 'timing-late': () => compareTiming('late'), calls: playCalls, 'call-direct': () => sampleCall('direct'), 'call-wick': () => sampleCall('wick') };

async function checkOldTrack() {
  await openChallenge('read-the-ice');
  await throwStone(OLD_TRACK_SHOT);
  await until(`broomline.session.match.world.delivered?.x > ${OLD_TRACK_SHOT.sweepFrom}`);
  await page.keyboard.down('Space');
  const { swept, left } = await shootFrame('old-track', 'stonePast', OLD_TRACK_SHOT.pictureAt, 'broomline.session.outlook');
  assert.equal(await page.locator('#big-score').textContent(), '1:2', 'the live score never runs ahead');
  await until("document.getElementById('card').open");
  await page.keyboard.up('Space');
  const played = await matchFacts();
  assert.deepEqual([played.result, played.score], [swept.result, swept.score], 'swept to the end, it counts what the picture says');
  console.log('old track', JSON.stringify({ swept: [swept.x, swept.y, swept.score], left: [left.x, left.y, left.score] }));
}

async function takeComparison() {
  await openChallenge('read-the-ice');
  await throwStone({ weight: 0.43, broomY: -1.4, turn: 1 });
  await until("document.getElementById('card').open");
  await compareOnFreshIce('fresh');
  await openSideBySide('2-same-throw-two-kinds-of-ice');
}

/**
 * When to sweep: the player's own throw is swept by Space at one time, the page then throws it
 * again swept at the other. What is asserted and printed is what was really swept.
 */
async function compareTiming(own) {
  const other = own === 'early' ? 'late' : 'early';
  await openChallenge('double-for-the-win');
  await throwStone(TIMING_SHOT);
  await until(`broomline.session.match.world.delivered?.x >= ${TIMING_SHOT.starts[own]}`);
  await page.keyboard.down('Space');
  await until(`broomline.session.match.lastThrow.sweep.steps >= ${TIMING_SHOT.sweepSteps - 15}`);
  await page.keyboard.up('Space');
  await until("document.getElementById('card').open");
  await shoot(`timing-${own}-card`);
  await page.getByRole('button', { name: `Same throw, swept ${other}` }).click();
  await until('broomline.session.isSliding && broomline.session.match.crew.working');
  await shoot(`timing-${own}-again`);
  await until("document.getElementById('card').open");
  assert.equal(await page.locator('#card h1').textContent(), 'The timing decided');
  await shoot(`timing-${own}-decided`);
  await page.getByRole('button', { name: 'See both side by side' }).click();
  await page.waitForTimeout(400);
  await shoot('3-when-you-sweep');
  const { early, late } = await read('Object.fromEntries(Object.entries(broomline.session.bothRuns).map(([way, { result, score, sweep, met, winner, hammer }]) => [way, { result, score, sweep, met, winner, hammer }]))');
  for (const [way, run] of Object.entries({ early, late })) {
    const said = (await page.locator(`#same-throw [data-way="${way}"]`).textContent()).replace(/\s+/g, ' ');
    console.log(`timing by hand ${own}: ${way} ${JSON.stringify(run)} | ${said.trim()}`);
    for (const words of [`${(run.sweep.steps / 100).toFixed(1)} s`, `${run.score.red}:${run.score.yellow}`, `${(-run.sweep.to).toFixed(1)} m`]) assert.ok(said.includes(words), words);
  }
  assert.equal(early.sweep.steps, late.sweep.steps);
  assert.deepEqual([early.met[0], early.winner, late.met[0], late.winner], ['yellow-guard', 'yellow', 'yellow-shot', 'red']);
  await page.keyboard.press('Enter');
  await until("document.getElementById('card').open && !document.getElementById('same-throw').open");
  assert.equal(await page.getByRole('button', { name: `Same throw, swept ${own}` }).count(), 1);
}

const CALL_GATES = { direct: -25.6, wick: -4.85 };
const callFacts = () => read(`(() => { const { callOutcome: o, calls, progress } = broomline.session; return { route: o.route, slow: o.slow, met: o.run.met, sweep: o.run.sweep, result: o.run.result.team + ' ' + o.run.result.points, score: o.run.score, made: o.made, mastered: o.mastered, count: calls.count, solved: progress.count }; })()`);

async function openCalls() {
  await page.getByRole('button', { name: /^(Tactical challenges|Challenges|All challenges)/ }).first().click();
  await page.locator('[data-challenge="double-for-the-win"]').click();
  await page.getByRole('button', { name: /^Call your contact/ }).click();
}

/**
 * One called throw: Enter, then Space held from `from` (a place on the sheet) after `wait` real
 * milliseconds, until so many steps have really been swept. The page's own clock is not touched.
 */
async function sweepCalled({ from, wait = 0, steps = 200, name = null }) {
  await page.waitForTimeout(150);
  await page.keyboard.press('Enter');
  if (from !== null) {
    await page.waitForFunction((x) => globalThis.broomline.session.match.world.delivered?.x >= x, from, { timeout: 60000, polling: 'raf' });
    if (wait) await page.waitForTimeout(wait);
    await page.keyboard.down('Space');
    if (name) await shoot(name);
    await page.waitForFunction((n) => !globalThis.broomline.session.isSliding || globalThis.broomline.session.match.lastThrow.sweep.steps >= n, steps, { timeout: 60000, polling: 'raf' });
    await page.keyboard.up('Space');
  }
  await until("document.getElementById('card').open");
  return callFacts();
}

/** The same route again and again at full speed, the key pressed at the gate and ever later behind it. */
async function sampleCall(route) {
  await openCalls();
  await page.getByRole('button', { name: `Call ${route}`, exact: false }).click();
  let made = 0;
  const keys = [[0, 0], [0, 0], [0, 0], [-0.25, 0], [-0.6, 0], [0, 100], [0, 200], [0, 300], [0, 420]]; // metres before the band, ms after it
  for (const [i, [early, wait]] of keys.entries()) {
    const facts = await sweepCalled({ from: CALL_GATES[route] + early, wait });
    assert.equal(facts.slow, false);
    if (facts.made) made++;
    console.log(`call ${route} ${i + 1}, key ${early ? `${-early} m before` : `${wait} ms after`} the band: ${JSON.stringify(facts)}`);
    if (i < keys.length - 1) await page.getByRole('button', { name: /^(Throw it again|Try again)/ }).click();
  }
  console.log(`call ${route}: ${made} of ${keys.length} made by a scripted keyboard at full speed`);
}

/** Wrong route, no sweep, practice, then both routes for real: only the last two light a badge. */
async function playCalls() {
  await openCalls();
  await shoot('calls-choice');
  const call = (name) => page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
  const check = (facts, wanted) => { console.log(`calls: ${JSON.stringify(facts)}`); assert.deepEqual([facts.route, facts.slow, facts.made, facts.mastered, facts.count], wanted); };
  await call('Call Wick');
  await page.waitForTimeout(500);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('KeyQ');
  assert.deepEqual(await read('[broomline.session.delivery.weight, broomline.session.delivery.broomY, broomline.session.delivery.turn]'), [0.74, 0, 1], 'the throw is set');
  await shoot('calls-aim');
  check(await sweepCalled({ from: CALL_GATES.direct }), ['wick', false, false, false, 0]);
  await shoot('calls-other-contact');
  await call('Try again');
  check(await sweepCalled({ from: null }), ['wick', false, false, false, 0]);
  await shoot('calls-unswept');
  await call('Try again');
  await page.keyboard.press('Enter');
  for (const [x, words] of [[-8, 'Wait'], [-6.3, 'Get ready'], [-4.8, 'Sweep now'], [-4, 'Past suggested band']]) {
    await page.waitForFunction((place) => globalThis.broomline.session.match.world.delivered?.x >= place, x, { timeout: 60000, polling: 'raf' });
    const [title, at, steps] = await read("[document.getElementById('cue-title').textContent, broomline.session.match.world.delivered.x, broomline.session.match.lastThrow.sweep.steps]");
    console.log(`calls: cue at ${at.toFixed(2)}: ${title}`);
    assert.equal(steps, 0);
    assert.ok(title.startsWith(words), `${title} at ${at}`);
  }
  await shoot('calls-past');
  await page.keyboard.down('Space'); // tried anyway, but let go at once: too short to count wherever it began
  await until('broomline.session.match.lastThrow.sweep.steps > 0');
  await page.keyboard.up('Space');
  await until("document.getElementById('card').open");
  check(await callFacts(), ['wick', false, false, false, 0]);
  assert.match(await page.locator('#card').textContent(), /begun past the band/);
  assert.ok((await callFacts()).sweep.steps < 100);
  await shoot('calls-past-result');
  await call('All calls');
  await call('Full speed');
  await call('Call Wick');
  check(await sweepCalled({ from: CALL_GATES.wick, name: 'calls-practice' }), ['wick', true, true, false, 0]);
  await shoot('calls-practised');
  await call('Now at full speed');
  check(await sweepCalled({ from: CALL_GATES.wick, name: 'calls-wick-sweeping' }), ['wick', false, true, true, 1]);
  await shoot('calls-wick-mastered');
  await call('Call Direct');
  check(await sweepCalled({ from: CALL_GATES.direct, name: 'calls-direct-sweeping' }), ['direct', false, true, true, 2]);
  await call('See your two routes');
  await page.waitForTimeout(400);
  await shoot('4-call-your-contact', 82);
  const board = (await page.locator('#same-throw').textContent()).replace(/\s+/g, ' ');
  for (const words of ['Gold first', 'Red, then gold', 'Both mastered']) assert.ok(board.includes(words), words);
  await page.keyboard.press('Enter');
  await until("document.getElementById('card').open && !document.getElementById('same-throw').open");
  assert.equal(await page.locator('.route.mastered').count(), 2);
  await shoot('calls-both');
  await call('Play it yourself');
  await page.waitForTimeout(300);
  assert.deepEqual(await read('[broomline.session.call, broomline.session.delivery.locked]'), [null, false]);
}

async function takeDouble() {
  await openChallenge('double-for-the-win');
  await throwStone(DOUBLE_SHOT);
  await until('broomline.session.paths.contacts.length > 1');
  assert.equal(await page.locator('#result-banner').isHidden(), true, 'nothing is told before the count');
  assert.equal(await page.locator('#big-score').textContent(), '1:2');
  await shootFrame('double-takeout-wins', 'counted');
  const { result, score, winner } = await matchFacts();
  const gone = await read("(() => { const { lastThrow, world } = broomline.session.match; return lastThrow.before.filter((s) => s.team === 'yellow' && !world.stones.some(({ id }) => id === s.id)).length; })()");
  const banner = (await page.locator('#result-banner').textContent()).replace(/\s+/g, ' ').trim();
  assert.deepEqual([gone, winner], [2, 'red']);
  for (const words of ['Double takeout', `Red +${result.points}`, `${score.red}:${score.yellow} Red wins`]) assert.ok(banner.includes(words), words);
  assert.equal(await page.locator('#big-score').textContent(), `${score.red}:${score.yellow}`);
  await until("document.getElementById('card').open");
  console.log('double', banner, JSON.stringify(result));
}

/** Opens the comparison from the result card, checks what each half says against the runs, and comes back. */
async function openSideBySide(name) {
  await page.getByRole('button', { name: 'See both side by side' }).click();
  await page.waitForTimeout(400);
  await shoot(name);
  const runs = await read('Object.entries(broomline.session.bothRuns).map(([ice, { result, nearest, score, hammer }]) => ({ ice, result, nearest, score, hammer }))');
  const names = { red: 'Red', yellow: 'Gold' };
  for (const { ice, result, nearest, score, hammer } of runs) {
    const said = await page.locator(`#same-throw [data-way="${ice}"]`).textContent();
    for (const words of [`${names[result.team]} +${result.points}`, `Red ${nearest.red.toFixed(2)} m`, `Gold ${nearest.yellow.toFixed(2)} m`, `${score.red}:${score.yellow}`, `Hammer ${names[hammer]}`]) {
      assert.ok(said.includes(words), `${ice}: ${words}`);
    }
    console.log('side by side', ice, said.replace(/\s+/g, ' ').trim());
  }
  await page.keyboard.press('Enter');
  await until("document.getElementById('card').open && !document.getElementById('same-throw').open");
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
  await playOn();
}

/** From wherever the match stands to its last stone. */
async function playOn() {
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
      if (facts.phase === 'finished') return page.keyboard.up('KeyF');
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
  if (!(scenario in PICTURES)) await page.keyboard.press('Enter'); // those leave by the list
  await page.waitForTimeout(300);
  if (scenario === 'match') await playMatch();
  else if (PICTURES[scenario]) await PICTURES[scenario]();
  else if (scenario === 'states') await playSweepStates();
  else if (['challenges', 'own-line', 'lane-trap', ...Object.keys(HAMMER_CHOICES)].includes(scenario)) {
    await page.keyboard.down('KeyF'); // past the opening, straight to the list
    await playOpening('miss');
    await page.keyboard.up('KeyF');
    await { challenges: playChallenges, 'own-line': playOwnLine, 'lane-trap': playLaneTrap, 'hammer-one': playForTheHammer, 'hammer-blank': playForTheHammer }[scenario]();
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
game.close();
process.exitCode = problems.length ? 1 : 0;
