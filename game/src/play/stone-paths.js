const POINT_EVERY = 0.04; // metres between two remembered points

/** Where every stone really went during one throw, which of them were struck or left play, and where they met. */
export class StonePaths {
  constructor() {
    this.clear();
  }

  clear() {
    this.runs = new Map();
    this.contacts = [];
  }

  /** Call after each physics step; `delivered` is the thrown stone, any other that moves was struck. */
  note(stones, delivered, contacts = []) {
    for (const { x, y, force } of contacts) this.contacts.push({ x, y, force });
    for (const stone of stones) {
      const run = this.runs.get(stone.id);
      if (!stone.moving && !run) continue;
      if (!run) {
        this.runs.set(stone.id, { id: stone.id, team: stone.team, struck: stone !== delivered, points: [{ x: stone.x, y: stone.y }], out: false });
        continue;
      }
      run.out = !stone.inPlay;
      const last = run.points.at(-1);
      if (Math.hypot(stone.x - last.x, stone.y - last.y) >= POINT_EVERY) run.points.push({ x: stone.x, y: stone.y });
    }
  }

  of(id) {
    return this.runs.get(id)?.points ?? [];
  }

  get struck() {
    return [...this.runs.values()].filter((run) => run.struck);
  }
}
