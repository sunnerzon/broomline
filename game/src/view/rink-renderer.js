import { drawGate } from './sweep-gate.js';
import { createRandom } from '../core/random.js';
import { STONE_RADIUS } from '../core/sheet.js';
import { ArenaLight } from './arena-light.js';
import { BrushTrail } from './brush-trail.js';
import { Camera, SheetOverview } from './camera.js';
import { IceSpray } from './ice-spray.js';
import { IceSurface } from './ice-surface.js';
import { ImpactEffects } from './impact-effects.js';
import { RINK, makeCanvas } from './palette.js';
import { OldTrackLabel } from './old-track.js';
import { drawOutlook } from './outlook-guides.js';
import { PolishLayer } from './polish-layer.js';
import {
  drawActiveRing, drawAimPath, drawAimThread, drawCountingHalo, drawForecast, drawMeasure, drawProjectedStop,
} from './shot-guides.js';
import { SideBySide } from './side-by-side.js';
import { drawStone, stoneScreenRadius } from './stone-art.js';
import { drawContact, drawStruckPath, drawThrownPath } from './throw-story.js';
import { drawEarlierRun, drawStoryTags } from './story-tags.js';
import { Sweepers, drawSkipBroom } from './sweepers.js';

const LEAVING_SECONDS = 0.5;       // a stone taken off the sheet fades rather than blinks out
const OVERVIEW_STONE_RADIUS = 3.2; // px; keeps the teams apart on the small map

/** Composes the live rink: the main broadcast view and the small map of the sheet. */
export class RinkRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.width = canvas.width;
    this.height = canvas.height;
    this.camera = new Camera();
    this.overview = new SheetOverview();
    this.trail = new BrushTrail();
    this.polish = new PolishLayer();
    this.oldTrack = new OldTrackLabel();
    this.spray = new IceSpray();
    this.light = new ArenaLight();
    this.ice = new IceSurface();
    this.sweepers = new Sweepers();
    this.impacts = new ImpactEffects();
    this.motionStreaks = { red: makeMotionStreak('red'), yellow: makeMotionStreak('yellow') };
    this.leaving = new Map();
    this.sideBySide = new SideBySide();
    this.clock = 0;
  }

  resize(cssWidth, cssHeight, dpr) {
    this.dpr = dpr;
    this.width = cssWidth;
    this.height = cssHeight;
    this.canvas.width = Math.round(cssWidth * dpr);
    this.canvas.height = Math.round(cssHeight * dpr);
    this.canvas.style.width = `${cssWidth}px`;
    this.canvas.style.height = `${cssHeight}px`;
    this.camera.pixelRatio = dpr;
  }

  /** Powder and a kick at a real contact. A stone the match has already taken off gives no angle, so nothing is drawn. */
  addImpact(hit, stones) {
    const [a, b] = [hit.a, hit.b].map((id) => stones.find((stone) => stone.id === id));
    if (!a || !b) return;
    const strength = this.impacts.add(hit, Math.atan2(b.y - a.y, b.x - a.x));
    if (strength > 0.3) this.camera.shake(strength * 0.8);
  }

  draw(state, dt) {
    const { ctx, camera } = this;
    this.clock += dt;
    camera.setViewport(state.mainView);
    camera.update(dt);
    this.impacts.update(dt);
    this.trail.update(dt);
    this.polish.read(state.ice, state.earlierIce);
    this.trackLeavingStones(state.stones, dt);
    const running = state.stones.find((s) => s.id === state.deliveredId) ?? null;
    this.sweepers.update(dt, {
      stone: running,
      team: state.sweepTeam,
      sweeping: state.sweeping,
      visible: state.showSweepers && running?.inPlay,
    });
    this.spray.update(dt, this.sweepers.scrubbingHeads());

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    if (this.sideBySide.runs) {
      this.sideBySide.draw(ctx, state.mainView, this.dpr);
      return;
    }
    this.within(state.mainView, () => this.drawMain(state));
    if (state.overview) {
      this.overview.setViewport(state.overview);
      this.within(state.overview, () => this.drawOverview(state));
    }
  }

  within({ x, y, width, height }, paint) {
    const { ctx } = this;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();
    paint();
    ctx.restore();
  }

  drawMain(state) {
    const { ctx, camera, clock } = this;
    this.ice.draw(ctx, camera, this.dpr);
    this.polish.draw(ctx, camera, 'main', this.dpr);
    this.trail.drawGlides(ctx, camera);
    this.trail.drawMarks(ctx, camera);
    this.ice.drawReflections(ctx, camera);
    this.light.draw(ctx, camera, this.dpr);
    if (state.trackIce) this.oldTrack.draw(ctx, camera, state.trackIce);
    if (state.gate) drawGate(ctx, camera, state.gate);

    const counting = state.counting ?? [];
    for (const stone of state.stones) {
      if (counting.includes(stone.id)) drawCountingHalo(ctx, camera, stone, clock);
    }
    if (state.aim) drawAimPath(ctx, camera, state.aim.path);
    const running = state.stones.find((s) => s.id === state.deliveredId && s.inPlay);
    if (state.outlook && running) drawOutlook(ctx, camera, running, state.outlook);
    else if (state.projected) {
      if (running) drawForecast(ctx, camera, running, state.projected.path);
      drawProjectedStop(ctx, camera, state.projected, clock);
    }

    for (const run of state.earlierRuns ?? []) drawEarlierRun(ctx, camera, run);
    if (state.thrown) drawThrownPath(ctx, camera, state.thrown.points, state.thrown.team);
    for (const run of state.struck) drawStruckPath(ctx, camera, run);
    for (const contact of state.contacts) drawContact(ctx, camera, contact);

    const radius = stoneScreenRadius(camera.scale);
    for (const stone of state.stones) if (stone.moving && stone.inPlay) this.drawMotion(stone);
    for (const stone of state.stones) this.drawStoneIn(camera, stone, radius);
    if (running) drawActiveRing(ctx, camera, running, state.sweeping);

    if (state.measureFrom) {
      for (const stone of state.stones) if (counting.includes(stone.id)) drawMeasure(ctx, camera, stone);
    }
    if (state.aim?.broom) {
      const { broom, team, turn } = state.aim;
      drawSkipBroom(ctx, camera, { x: broom.x, y: broom.y, team, turn });
    }
    this.spray.draw(ctx, camera);
    this.sweepers.draw(ctx, camera);
    this.impacts.draw(ctx, camera);
    if (state.story) drawStoryTags(ctx, camera, state.story);
  }

  drawOverview(state) {
    const { ctx, overview } = this;
    const { x, y, width, height } = state.overview;
    ctx.fillStyle = RINK.stripPanel;
    ctx.fillRect(x, y, width, height);
    this.ice.drawOverview(ctx, overview, this.dpr);
    this.polish.draw(ctx, overview, 'overview', this.dpr);
    this.trail.drawGlides(ctx, overview);
    if (state.gate) drawGate(ctx, overview, state.gate);
    if (state.aim) drawAimThread(ctx, overview, state.aim.path);
    if (state.projected) drawProjectedStop(ctx, overview, state.projected, this.clock);
    const radius = Math.max(OVERVIEW_STONE_RADIUS, stoneScreenRadius(overview.scale));
    for (const stone of state.stones) this.drawStoneIn(overview, stone, radius);
    this.drawCameraWindow();
  }

  drawStoneIn(camera, stone, radius) {
    const { ctx } = this;
    let alpha = 1;
    if (!stone.inPlay) {
      alpha = (this.leaving.get(stone.id) ?? 0) / LEAVING_SECONDS;
      if (alpha <= 0) return;
    }
    const x = camera.originX + stone.x * camera.scale;
    const y = camera.originY + stone.y * camera.scale;
    const { viewport } = camera;
    if (x < viewport.x - radius * 2 || x > viewport.x + viewport.width + radius * 2) return;
    ctx.globalAlpha = alpha;
    drawStone(ctx, stone, x, y, radius, this.dpr);
    ctx.globalAlpha = 1;
  }

  /** Thin lines drawn out behind a stone that is really moving, longer the faster it runs. */
  drawMotion(stone) {
    const speed = Math.hypot(stone.vx, stone.vy);
    if (speed < 0.08) return;
    const { ctx, camera } = this;
    const at = camera.toScreen(stone.x, stone.y);
    const length = Math.min(1.5, speed * 0.62) * camera.scale;
    const half = STONE_RADIUS * camera.scale;
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(Math.atan2(stone.vy, stone.vx));
    ctx.drawImage(this.motionStreaks[stone.team], -length, -half, length, half * 2);
    ctx.restore();
  }

  /** A frame around the stretch of ice the main view is showing. */
  drawCameraWindow() {
    const { ctx, overview, camera } = this;
    const { viewport } = camera;
    const inset = 1.5;
    const strip = overview.viewport;
    const left = Math.max(strip.x + inset, overview.originX + camera.toSheet(viewport.x, 0).x * overview.scale);
    const right = Math.min(
      strip.x + strip.width - inset,
      overview.originX + camera.toSheet(viewport.x + viewport.width, 0).x * overview.scale,
    );
    const half = strip.height / 2 - inset;
    const top = overview.originY - half;
    const bottom = overview.originY + half;
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.lineJoin = 'miter';
    ctx.lineWidth = 3;
    ctx.strokeStyle = RINK.board;
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  }

  /** Counts down the fade of stones that were on the ice a moment ago. */
  trackLeavingStones(stones, dt) {
    for (const stone of stones) {
      if (stone.inPlay) this.leaving.set(stone.id, LEAVING_SECONDS);
      else if (this.leaving.has(stone.id)) {
        this.leaving.set(stone.id, Math.max(0, this.leaving.get(stone.id) - dt));
      }
    }
  }
}

function makeMotionStreak(team) {
  const canvas = makeCanvas(256, 64);
  const ctx = canvas.getContext('2d');
  const random = createRandom(31);
  for (let i = 0; i < 26; i++) {
    const y = 4 + random.next() * 56;
    const from = random.next() * 150;
    const along = ctx.createLinearGradient(from, 0, 256, 0);
    const colour = i % 3 ? '255,255,255' : team === 'red' ? '213,42,54' : '196,140,20';
    along.addColorStop(0, `rgba(${colour},0)`);
    along.addColorStop(1, `rgba(${colour},${0.3 + random.next() * 0.45})`);
    ctx.fillStyle = along;
    ctx.fillRect(from, y, 256 - from, 1 + random.next() * 2);
  }
  return canvas;
}
