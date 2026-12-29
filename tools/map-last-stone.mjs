// Maps every delivery of the opening problem to its result, to tune the layout by physics.
// Usage: node tools/map-last-stone.mjs
import { StoneWorld, createStone } from '../game/src/core/stone-physics.js';
import { angleToBroom, weightToSpeed } from '../game/src/core/shot-solver.js';
import { createLastStoneLayout } from '../game/src/play/last-stone.js';
import { scoreEnd } from '../game/src/core/curling-rules.js';

const SWEEPS = { none: () => false, late: (s) => s.x > -12, early: (s) => s.x > -28 && s.x < -16 };

function play(weight, broomY, turn, sweep) {
  const world = new StoneWorld(createLastStoneLayout());
  world.deliver(createStone('red-last', 'red', 0, 0), { speed: weightToSpeed(weight), aimAngle: angleToBroom(broomY), turn });
  world.settle(sweep);
  const result = scoreEnd(world.stones);
  return result.team === 'red' ? result.points : -result.points;
}

for (const turn of [1, -1]) {
  for (const [name, sweep] of Object.entries(SWEEPS)) {
    console.log(`turn ${turn > 0 ? 'clockwise' : 'counter-clockwise'}, sweep ${name}: rows = weight, columns = broom y -2.2..2.2; digits = red points, . = yellow scores`);
    const tally = {};
    for (let w = 0.3; w <= 1.001; w += name === 'none' ? 0.02 : 0.05) {
      let row = '';
      for (let b = -2.2; b <= 2.2; b += 0.05) {
        const points = play(w, b, turn, sweep);
        tally[points] = (tally[points] ?? 0) + 1;
        row += points > 0 ? points : points === 0 ? '-' : '.';
      }
      console.log(w.toFixed(2), row);
    }
    console.log(tally);
  }
}
