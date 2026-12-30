const MAX_FLECKS = 300;
const FLECKS_PER_SECOND = 340; // at each broom head

/** Fine frost thrown up by a broom that is really scrubbing: a third of a second, then gone. */
export class IceSpray {
  constructor() {
    this.flecks = [];
    this.owed = 0;
  }

  /** `heads` are the broom heads on the ice now; none when nobody sweeps. */
  update(dt, heads) {
    for (const fleck of this.flecks) {
      fleck.age += dt;
      fleck.x += fleck.vx * dt;
      fleck.y += fleck.vy * dt;
    }
    this.flecks = this.flecks.filter((fleck) => fleck.age < fleck.life);
    this.owed = heads.length ? this.owed + dt * FLECKS_PER_SECOND : 0;
    for (; this.owed >= 1; this.owed--) for (const head of heads) this.throwUp(head);
  }

  throwUp({ x, y, travel }) {
    if (this.flecks.length >= MAX_FLECKS) return;
    const side = travel || (Math.random() < 0.5 ? -1 : 1);
    this.flecks.push({
      x: x + (Math.random() - 0.5) * 0.24,
      y: y + side * 0.05,
      vx: 0.2 + Math.random() * 1.1,
      vy: side * (0.3 + Math.random() * 1.3),
      size: 0.012 + Math.random() * 0.028,
      age: 0,
      life: 0.12 + Math.random() * 0.22,
    });
  }

  draw(ctx, camera) {
    if (!this.flecks.length) return;
    ctx.save();
    for (const pass of ['shade', 'light']) {
      ctx.fillStyle = pass === 'shade' ? '#6f93b3' : '#ffffff';
      const offset = pass === 'shade' ? 0.8 : 0;
      for (const fleck of this.flecks) {
        ctx.globalAlpha = (1 - fleck.age / fleck.life) * (pass === 'shade' ? 0.45 : 0.95);
        const { x, y } = camera.toScreen(fleck.x, fleck.y);
        ctx.beginPath();
        ctx.arc(x + offset, y + offset, fleck.size * camera.scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
