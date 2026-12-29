// Plays the real page with real mouse and keyboard input and reports what happened.
// Usage: node tests/play-in-browser.mjs <draw|takeout|miss|sweep-late|match> [screenshot directory]
// PLAYWRIGHT names the playwright module to use when it is not installed beside the game.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const gameRoot = join(import.meta.dirname, '..', 'game');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const OPENING_SHOTS = {
  draw: { weight: 0.48, broomY: -1.55, turn: 1 },
  takeout: { weight: 0.82, broomY: 0.16, turn: 1 },
  miss: { weight: 0.48, broomY: 0, turn: 1 },
  'sweep-late': { weight: 0.31, broomY: -1.4, turn: 1, sweepFrom: -13 },
};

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
const problems = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(String(e)));
page.on('requestfailed', (r) => problems.push(`failed ${r.url()}`));
page.on('request', (r) => { if (!r.url().startsWith(origin) && !r.url().startsWith('data:')) problems.push(`outside request ${r.url()}`); });

const read = (expression) => page.evaluate(expression);
const until = (expression, timeout = 60000) => page.waitForFunction(expression, null, { timeout, polling: 30 });
const shoot = async (name) => { if (shotsDirectory) await page.screenshot({ path: join(shotsDirectory, `${name}.jpg`), type: 'jpeg', quality: 88 }); };

/** Sets broom, turn and weight with the mouse, then lets go. */
async function throwStone({ weight, broomY, turn }) {
  const start = { x: 1000, y: await read(`broomline.renderer.camera.toScreen(0, ${broomY}).y`) };
  await page.keyboard.press(turn > 0 ? 'KeyE' : 'KeyQ');
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - weight * 230, start.y, { steps: 4 });
  await page.mouse.move(start.x - weight * 460, start.y, { steps: 4 });
  await shoot('aiming');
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
  await until('!broomline.session.isSliding');
  await page.keyboard.up('Space');
  await page.waitForTimeout(900);
  await shoot('counted');
  await until("document.getElementById('panel').open");
  await shoot('report');
  const facts = await matchFacts();
  console.log(name, JSON.stringify({ result: facts.result, score: facts.score, winner: facts.winner }));
  return facts;
}

/** Plays Red with the rival's own planner for advice, but through the mouse and Space. */
async function playMatch() {
  await playOpening('miss');
  await page.getByRole('button', { name: 'Match: 4 ends' }).click();
  await page.keyboard.down('KeyF');
  await page.evaluate(async () => {
    globalThis.advisor = await import('./src/play/skip-ai.js');
    globalThis.solver = await import('./src/core/shot-solver.js');
    globalThis.advice = null;
  });
  let sweeping = false;
  for (;;) {
    const state = await read(`({ aim: broomline.session.canAim, phase: broomline.session.match.phase, panel: document.getElementById('panel').open,
      sweep: broomline.session.isSliding && broomline.session.slidingTeam === 'red' && advice !== null
        && advisor.rivalWantsSweep(broomline.session.match.world.ice, broomline.session.match.world.delivered, advice) })`);
    if (state.sweep !== sweeping) {
      sweeping = state.sweep;
      await page.keyboard[sweeping ? 'down' : 'up']('Space');
    }
    if (state.panel) {
      const facts = await matchFacts();
      const last = facts.line.at(-1);
      console.log(`end ${last.end} hammer ${last.hammer} -> ${last.team ?? 'blank'} ${last.points}, score ${facts.score.red}-${facts.score.yellow}`);
      if (facts.phase === 'finished') { await shoot('match-final'); return; }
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
  await page.goto(`${origin}/?seed=7`);
  await until("document.getElementById('panel').open");
  await shoot('opening');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  if (scenario === 'match') await playMatch();
  else await playOpening(scenario);
} catch (error) {
  problems.push(String(error));
  await shoot('failure');
}
console.log(problems.length ? `PROBLEMS\n${[...new Set(problems)].join('\n')}` : 'no console errors, no outside requests');
await browser.close();
server.close();
process.exitCode = problems.length ? 1 : 0;
