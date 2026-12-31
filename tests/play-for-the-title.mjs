// Plays one whole quick match on the real page, by mouse and keyboard, down to a level score and red's
// last stone, and photographs it. Then sweeps on, or lifts the brooms, and checks the real result.
// Usage: node tests/play-for-the-title.mjs <sweep|leave> [screenshot directory]
// The page's frames are stepped evenly and wait for each key, so the same seed always plays the same match.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { serveGame } from './serve-game.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [ending = 'sweep', shotsDirectory = null] = process.argv.slice(2);
const SEED = 4016; // found by playing many matches: level at the last stone, with gold lying closest
const LAST = { weight: 0.34, broomY: -1.50, turn: 1, watchFrom: -12, sweepFrom: -9, pictureAt: -3.7 };
const FRAMES_AT_ONCE = 40; // while nothing needs to be seen

const game = await serveGame();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const problems = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(String(e)));
page.on('request', (r) => { if (!r.url().startsWith(game.origin) && !r.url().startsWith('data:')) problems.push(`outside request ${r.url()}`); });

await page.addInitScript(() => {
  const next = requestAnimationFrame.bind(globalThis);
  let clock = 1000;
  let waiting = [];
  Object.assign(globalThis, { framesAtOnce: 1, todo: null });
  globalThis.requestAnimationFrame = (draw) => { waiting.push(draw); };
  (function step() {
    next(step);
    for (let i = 0; i < globalThis.framesAtOnce && !globalThis.todo; i++) {
      globalThis.todo = globalThis.nextTask?.() ?? null;
      if (globalThis.todo) return;
      clock += 1000 / 60;
      const frames = waiting;
      waiting = [];
      for (const draw of frames) draw(clock);
    }
  })();
});

/** The player's side: a planner's advice, thrown with a loose hand, and brooms by the same advice. */
async function sitDown(last) {
  const [ai, solver] = await Promise.all([import('./src/play/skip-ai.js'), import('./src/core/shot-solver.js')]);
  const { session, renderer } = globalThis.broomline;
  const card = document.getElementById('card');
  const draw = renderer.draw.bind(renderer);
  renderer.draw = (state, dt) => {
    if (globalThis.framesAtOnce === 1) return draw(state, dt);
    renderer.camera.setViewport(state.mainView);
    return renderer.camera.update(dt);
  };
  session.startMatch('quick');
  card.close();
  let advice = null;
  let sweeping = false;
  const table = { watching: false, photographed: false, liftBrooms: false };
  globalThis.table = table;
  const isLast = () => session.match.isFinalStone && session.match.throwing === 'red';
  globalThis.nextTask = () => {
    if (card.open) return 'card';
    if (session.canAim) return 'aim';
    const { world } = session.match;
    const wanted = session.isSliding && session.slidingTeam === 'red' && (isLast()
      ? world.delivered?.x > last.sweepFrom && !table.liftBrooms
      : Boolean(advice) && ai.rivalWantsSweep(world.ice, world.delivered, advice));
    if (wanted !== sweeping && session.isSliding) {
      sweeping = wanted;
      return sweeping ? 'down' : 'up';
    }
    if (isLast() && !table.watching && world.delivered?.x > last.watchFrom) return 'watch';
    return isLast() && !table.photographed && world.delivered?.x > last.pictureAt ? 'picture' : null;
  };
  table.chooseShot = () => {
    const { match, random } = session;
    if (isLast()) return { ...last, isLast: true };
    const planning = ai.planShot(match, random, ai.SKILL.player);
    let step;
    do step = planning.next(); while (!step.done);
    const lead = match.score.red - match.score.yellow;
    const early = lead > 2 ? 1 : 0.1;
    const third = lead > 0 ? 0.9 : 0.1;
    const looseness = match.end <= 2 ? early : match.end === 3 ? third : 0.45;
    advice = looseness > 0.4 ? null : step.value;
    const off = () => (random.next() - 0.5) * looseness;
    return {
      weight: Math.max(0.25, Math.min(0.95, solver.weightForSpeed(step.value.shot.speed) + off() * 0.12)),
      broomY: Math.max(-2, Math.min(2, step.value.broomY + off() * 1.1)),
      turn: step.value.turn,
    };
  };
}

async function throwStone({ weight, broomY, turn }) {
  const y = await page.evaluate((at) => globalThis.broomline.renderer.camera.toScreen(0, at).y, broomY);
  await page.keyboard.press(turn > 0 ? 'KeyE' : 'KeyQ');
  await page.mouse.move(1000, y);
  await page.mouse.down();
  await page.mouse.move(1000 - weight * 230, y);
  await page.mouse.move(1000 - weight * 460, y);
  await page.mouse.up();
}

const facts = () => page.evaluate(() => {
  const { match: { score, result, winner, phase, end }, outlook } = globalThis.broomline.session;
  return { score, result, winner, phase, end, outlook };
});

/** The moment itself: the score still level on the board, and both ways it can go. */
async function photograph() {
  const seen = await facts();
  if (shotsDirectory) await page.screenshot({ path: join(shotsDirectory, '1-sweep-for-the-title.jpg'), type: 'jpeg', quality: 86 });
  assert.equal(await page.locator('#big-score').textContent(), '2:2', 'the live score never runs ahead');
  await page.evaluate((lift) => { Object.assign(globalThis.table, { photographed: true, liftBrooms: lift }); globalThis.framesAtOnce = 40; }, ending === 'leave');
  return seen.outlook;
}

let outlook = null;
try {
  await page.goto(`${game.origin}/?seed=${SEED}`);
  await page.waitForFunction(() => globalThis.broomline && globalThis.document.getElementById('card').open);
  await page.keyboard.press('Enter');
  await page.evaluate(sitDown, LAST);
  await page.keyboard.down('KeyF');
  await page.evaluate((frames) => { globalThis.framesAtOnce = frames; }, FRAMES_AT_ONCE);
  for (;;) {
    await page.waitForFunction(() => globalThis.todo, null, { timeout: 20000, polling: 5 });
    const todo = await page.evaluate(() => globalThis.todo);
    if (todo === 'picture') outlook = await photograph();
    else if (todo === 'aim') {
      const shot = await page.evaluate(() => globalThis.table.chooseShot());
      if (shot.isLast) await page.keyboard.up('KeyF');
      await throwStone(shot);
    } else if (todo === 'watch') {
      await page.evaluate(() => { globalThis.table.watching = true; globalThis.framesAtOnce = 1; }); // every frame drawn from here on
    } else if (todo === 'card') {
      const { phase, end, score } = await facts();
      console.log(`end ${end}: ${score.red}:${score.yellow}`);
      if (phase === 'finished') break;
      await page.keyboard.press('Enter');
    } else await page.keyboard[todo]('Space');
    await page.evaluate(() => { globalThis.todo = null; });
  }
  const { score, result, winner } = await facts();
  const told = ending === 'sweep' ? outlook.swept : outlook.left;
  assert.deepEqual([score, result], [told.score, told.result], 'the match ends as the picture said it would');
  assert.equal(winner, ending === 'sweep' ? 'red' : 'yellow');
  assert.equal(await page.locator('#big-score').textContent(), `${score.red}:${score.yellow}`);
  console.log(`${ending}: ${winner} wins ${score.red}:${score.yellow}, told (${told.x.toFixed(3)}, ${told.y.toFixed(3)})`);
} catch (error) {
  problems.push(String(error));
}
console.log(problems.length ? `PROBLEMS\n${[...new Set(problems)].join('\n')}` : 'no console errors, no outside requests');
await browser.close();
game.close();
process.exitCode = problems.length ? 1 : 0;
