const CHIP_LIFE = 0.7;
const RING_LIFE = 0.45;
const MAX_CHIPS = 220;
const HARD_HIT = 2;                // m/s of closing speed that counts as full force

/** Ice chips and a spreading ring where two stones meet. Purely decorative. */
export class ImpactEffects {
  constructor() {
    this.chips = [];
    this.rings = [];
  }

  /** Returns the hit's strength from 0 to 1. */
  add({ x, y, force }) {
    const strength = Math.min(1, force / HARD_HIT);
    if (strength < 0.03) return strength;
    this.rings.push({ x, y, age: 0, strength });
    const count = Math.min(MAX_CHIPS - this.chips.length, Math.round(6 + strength * 34));
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.3 + Math.random() * 1.8) * (0.35 + strength);
      this.chips.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        angle,
        size: 0.02 + Math.random() * 0.04,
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
      chip.angle += dt * 6;
    }
    for (const ring of this.rings) ring.age += dt;
    if (this.chips.length) this.chips = this.chips.filter((c) => c.age < CHIP_LIFE);
    if (this.rings.length) this.rings = this.rings.filter((r) => r.age < RING_LIFE);
  }

  draw(ctx, camera) {
    if (!this.chips.length && !this.rings.length) return;
    const origin = camera.toScreen(0, 0);
    ctx.save();
    ctx.translate(origin.x, origin.y);
    ctx.scale(camera.scale, camera.scale);
    for (const ring of this.rings) {
      const t = ring.age / RING_LIFE;
      const radius = 0.08 + (0.25 + ring.strength * 0.6) * (1 - (1 - t) ** 3);
      for (const [width, colour] of [[0.07, '#1f6f94'], [0.035, '#ffffff']]) {
        ctx.globalAlpha = (1 - t) * (0.4 + ring.strength * 0.6);
        ctx.lineWidth = width * (1 - t * 0.6);
        ctx.strokeStyle = colour;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    for (const chip of this.chips) {
      ctx.globalAlpha = 1 - chip.age / CHIP_LIFE;
      ctx.fillStyle = chip.dark ? '#3c8fb4' : '#ffffff';
      const along = Math.cos(chip.angle) * chip.size;
      const across = Math.sin(chip.angle) * chip.size;
      ctx.beginPath();
      ctx.moveTo(chip.x + along, chip.y + across);
      ctx.lineTo(chip.x - across * 0.6, chip.y + along * 0.6);
      ctx.lineTo(chip.x - along * 0.7, chip.y - across * 0.7);
      ctx.fill();
    }
    ctx.restore();
  }
}
