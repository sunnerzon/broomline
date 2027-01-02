// Plays a whole club match on the real page: eight ends of sixteen stones, started with the Club match
// button, thrown by mouse, swept with Space, against the real rival. Checks the line score end by end,
// every call of the rival against its plan, and takes the second screenshot on the way.
// Usage: node tests/play-club-match.mjs [screenshot directory]
// SEED plays another match; SCOUT=1 then photographs every crowded moment of ends 4 to 7 instead.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { serveGame } from './serve-game.mjs';
import { openSteppedPage } from './stepped-page.mjs';

const [shotsDirectory = null] = process.argv.slice(2);
const SEED = Number(process.env.SEED ?? 8);
const SCOUT = Boolean(process.env.SCOUT);
const PICTURE = { end: 5, stone: 12, framesAfterHit: 2 }; // found by scouting; the frame is the only thing chosen here
const CALLS = { draw: 'Gold calls a draw', guard: 'Gold calls a guard', takeout: 'Gold calls a take-out' };
const FRAMES_AT_ONCE = 40; // while nothing needs to be seen

const game = await serveGame();
const { browser, page, problems, throwStone } = await openSteppedPage(game);

/** The player's side, a planner's advice with its own dice, and the moments to stop for. */
async function sitDown({ seed, scout, picture, framesAtOnce }) {
  const [ai, solver, { createRandom }, { HACK }] = await Promise.all([import('./src/play/skip-ai.js'), import('./src/core/shot-solver.js'), import('./src/core/random.js'), import('./src/core/sheet.js')]);
  const { session, renderer } = globalThis.broomline;
  const card = document.getElementById('card');
  const random = createRandom(seed + 1000);
  const draw = renderer.draw.bind(renderer);
  renderer.draw = (state, dt) => {
    if (globalThis.framesAtOnce === 1) return draw(state, dt);
    renderer.camera.setViewport(state.mainView);
    return renderer.camera.update(dt);
  };
  let advice = null;
  let sweeping = false;
  let told = null;   // the rival's stone whose call has been read
  let taken = null;  // the last moment photographed
  let hitFrames = 0;
  globalThis.nextTask = () => {
    if (card.open) return 'card';
    if (session.canAim) return renderer.camera.zoom === 1 ? 'aim' : null; // as a person would, once the view is back
    const { match, slidingTeam } = session;
    const { world } = match;
    if (!session.isSliding) return null;
    const wanted = slidingTeam === 'red' && ai.rivalWantsSweep(world.ice, world.delivered, advice);
    if (wanted !== sweeping) {
      sweeping = wanted;
      return sweeping ? 'down' : 'up';
    }
    const stone = match.delivered + 1;
    const id = `${match.end}.${stone}`;
    if (slidingTeam === 'yellow' && told !== id) { told = id; return 'call'; }
    const near = world.stones.filter((s) => s.inPlay && s.x > -5).length;
    const pictured = !scout && match.end === picture.end && stone === picture.stone;
    const wantedStone = scout ? match.end >= 4 && match.end <= 7 && near >= 8 : pictured;
    globalThis.framesAtOnce = wantedStone && world.delivered?.x > -12 ? 1 : framesAtOnce;
    hitFrames = world.delivered?.touched || world.stones.some((s) => s.moving && s !== world.delivered) ? hitFrames + 1 : 0;
    const moment = hitFrames === (scout ? 4 : picture.framesAfterHit) ? 'hit' : match.crew.working && world.delivered?.x > -3.9 && !hitFrames ? 'sweep' : null;
    if (!wantedStone || !moment || taken === id + moment || (!scout && moment !== 'hit')) return null;
    taken = id + moment;
    return `picture ${moment}`;
  };
  globalThis.adviceForRed = () => {
    const planning = ai.planShot(session.match, random, ai.SKILL.player);
    let step;
    do step = planning.next(); while (!step.done);
    advice = step.value;
    const shot = ai.releaseForSweepers(session.match.world.ice, advice); // a little light, to be swept home
    return { weight: solver.weightForSpeed(shot.speed), broomY: Math.tan(shot.aimAngle) * -HACK, turn: shot.turn };
  };
  globalThis.framesAtOnce = framesAtOnce;
}

const facts = () => page.evaluate(() => {
  const { session } = globalThis.broomline;
  const { format, ends, stonesPerTeam, end, delivered, score, lineScore, hammer, result, winner, phase, world, crew } = session.match;
  return {
    format, ends, stonesPerTeam, end, delivered, score, lineScore, hammer, result, winner, phase, team: session.slidingTeam, call: session.plan?.kind ?? null,
    swept: crew.working, stones: world.stones.filter((s) => s.inPlay).map(({ id, team, x, y, moving }) => ({ id, team, x: +x.toFixed(2), y: +y.toFixed(2), moving })),
  };
});
const text = (selector) => page.locator(selector).textContent();
/** The line score as it stands on the page: a list of cells for each side. */
const shownLine = () => page.evaluate(() => [...document.querySelectorAll('#line-score tbody tr')].map((row) => [...row.querySelectorAll('td')].map((cell) => cell.textContent)));

/** At most one side scores in an end, and the ends add up to the score. */
function checkLineScore({ lineScore, score }) {
  const totals = { red: 0, yellow: 0 };
  lineScore.forEach(({ end, hammer, team, points }, index) => {
    assert.equal(end, index + 1);
    assert.equal(team === null, points === 0, 'a blank end scores nothing, any other end one side only');
    if (team) totals[team] += points;
    const next = lineScore[index + 1];
    if (next) assert.equal(next.hammer, team === null ? hammer : team === 'red' ? 'yellow' : 'red', `hammer of end ${end + 1}`);
  });
  assert.deepEqual(totals, score);
}

/** What the page says while the rival's stone runs, held against the match itself. */
async function checkPanel(seen) {
  assert.match(await text('#line-score h2'), /^club match$/i);
  assert.equal(await text('#end-label'), seen.end > 8 ? `Extra ${seen.end - 8}` : `End ${seen.end}/8`);
  assert.equal(await text('#line-score p'), CALLS[seen.call]);
  assert.equal(await text('#cue-title'), CALLS[seen.call]);
  const ends = Math.max(8, seen.end);
  const expected = ['red', 'yellow'].map((team) => [...Array.from({ length: ends }, (_, i) => {
    const played = seen.lineScore[i];
    return played ? String(played.team === team ? played.points : 0) : '–';
  }), String(seen.score[team])]);
  assert.deepEqual(await shownLine(), expected);
}

const thrown = { red: 0, yellow: 0 };
const calls = { draw: 0, guard: 0, takeout: 0 };
let sweeps = 0;
let photographed = null;
try {
  await page.goto(`${game.origin}/?seed=${SEED}`);
  await page.waitForFunction(() => globalThis.broomline && globalThis.document.getElementById('card').open);
  await page.getByRole('button', { name: 'Tactical challenges' }).click();
  await page.getByRole('button', { name: 'Club 8×8' }).click();
  await page.keyboard.press('KeyN');
  const start = await facts();
  assert.deepEqual([start.format, start.ends, start.stonesPerTeam, start.score], ['club', 8, 8, { red: 0, yellow: 0 }]);
  await page.evaluate(sitDown, { seed: SEED, scout: SCOUT, picture: PICTURE, framesAtOnce: FRAMES_AT_ONCE });
  await page.keyboard.down('KeyF');
  for (;;) {
    await page.waitForFunction(() => globalThis.todo, null, { timeout: 20000, polling: 5 });
    const todo = await page.evaluate(() => globalThis.todo);
    if (todo === 'aim') {
      thrown.red++;
      await throwStone(await page.evaluate(() => globalThis.adviceForRed()));
    } else if (todo === 'call') {
      const seen = await facts();
      thrown.yellow++;
      calls[seen.call]++;
      await checkPanel(seen);
    } else if (todo.startsWith('picture')) {
      const seen = await facts();
      const name = SCOUT ? `s${SEED}-e${seen.end}-${seen.delivered + 1}-${todo.slice(8)}-${seen.stones.length}` : '2-club-match';
      if (shotsDirectory) await page.screenshot({ path: join(shotsDirectory, `${name}.jpg`), type: 'jpeg', quality: SCOUT ? 60 : 84 });
      if (SCOUT) console.log(`${name} ${seen.score.red}:${seen.score.yellow} ${seen.team} ${seen.team === 'yellow' ? seen.call : ''} ${seen.stones.filter((s) => s.x < -2.3 && s.y < -0.8).length} behind the panel`);
      else {
        photographed = seen;
        await checkPanel(seen);
      }
    } else if (todo === 'card') {
      const seen = await facts();
      checkLineScore(seen);
      assert.equal(thrown.red + thrown.yellow, seen.end * 16, 'sixteen stones an end');
      assert.equal(thrown.red, thrown.yellow);
      assert.equal(await text('#big-score'), `${seen.score.red}:${seen.score.yellow}`);
      const last = seen.lineScore.at(-1);
      console.log(`end ${last.end}: hammer ${last.hammer}, ${last.team ?? 'blank'} ${last.points}, ${seen.score.red}:${seen.score.yellow}`);
      if (seen.phase === 'finished') break;
      await page.keyboard.press('Enter');
    } else {
      if (todo === 'down') sweeps++;
      await page.keyboard[todo]('Space');
    }
    await page.evaluate(() => { globalThis.todo = null; });
  }
  const { winner, score, end } = await facts();
  assert.ok(end >= 8 && score[winner] === Math.max(score.red, score.yellow));
  console.log(`${winner} wins ${score.red}:${score.yellow}; ${thrown.red} + ${thrown.yellow} stones, Space pressed for ${sweeps} sweeps, gold called ${JSON.stringify(calls)}`);
  if (photographed) console.log(`picture: ${JSON.stringify(photographed)}`);
} catch (error) {
  problems.push(String(error));
}
console.log(problems.length ? `PROBLEMS\n${[...new Set(problems)].join('\n')}` : 'no console errors, no outside requests');
await browser.close();
game.close();
process.exitCode = problems.length ? 1 : 0;
