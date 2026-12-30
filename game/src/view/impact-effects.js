const CHIP_LIFE = 0.7;
const MAX_CHIPS = 420;
const HARD_HIT = 2;                // m/s of closing speed that counts as full force

/** Ice powder knocked loose where two stones really met: squeezed out sideways, across the line of the hit. */
export class ImpactEffects {
  constructor() {
    this.chips = [];
  }

  /** Returns the hit's strength from 0 to 1. */
  add({ x, y, force }, line = 0) {
    const strength = Math.min(1, force / HARD_HIT);
    if (strength < 0.03) return strength;
    const count = Math.min(MAX_CHIPS - this.chips.length, Math.round(10 + strength * 170));
    for (let i = 0; i < count; i++) {
      const side = Math.random() < 0.5 ? 1 : -1;
      const angle = line + side * Math.PI / 2 + (Math.random() - 0.5) * 1.5;
      const speed = (0.4 + Math.random() * 5.2) * (0.35 + strength);
      const out = side * Math.random() * 0.12;
      this.chips.push({
        x: x - Math.sin(line) * out,
        y: y + Math.cos(line) * out,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 0.006 + Math.random() ** 3 * 0.03,
        age: Math.random() * 0.15,
        dark: i % 3 === 0,
      });
    }
    return strength;
  }

  update(dt) {
    const drag = Math.exp(-4 * dt);
    for (const chip of this.chips) {
      chip.age += dt;
      chip.x += chip.vx * dt;
      chip.y += chip.vy * dt;
      chip.vx *= drag;
      chip.vy *= drag;
    }
    if (this.chips.length) this.chips = this.chips.filter((c) => c.age < CHIP_LIFE);
  }

  draw(ctx, camera) {
    if (!this.chips.length) return;
    const origin = camera.toScreen(0, 0);
    ctx.save();
    ctx.translate(origin.x, origin.y);
    ctx.scale(camera.scale, camera.scale);
    for (const chip of this.chips) {
      ctx.globalAlpha = 1 - chip.age / CHIP_LIFE;
      ctx.fillStyle = chip.dark ? '#8aa6c0' : '#ffffff';
      ctx.beginPath();
      ctx.arc(chip.x, chip.y, chip.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
