// Opens the real page with its frames stepped evenly. Between two frames the page can hand over a task
// (`nextTask`) and then waits until it is done (`todo = null`), so the same seed always plays the same match.
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

export async function openSteppedPage(game) {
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

  /** Sets turn, broom and weight by key and mouse, then lets go. */
  async function throwStone({ weight, broomY, turn }) {
    const y = await page.evaluate((at) => globalThis.broomline.renderer.camera.toScreen(0, at).y, broomY);
    await page.keyboard.press(turn > 0 ? 'KeyE' : 'KeyQ');
    await page.mouse.move(1000, y);
    await page.mouse.down();
    await page.mouse.move(1000 - weight * 230, y);
    await page.mouse.move(1000 - weight * 460, y);
    await page.mouse.up();
  }

  return { browser, page, problems, throwStone };
}
