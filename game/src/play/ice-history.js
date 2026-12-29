import { BurnishedIce } from '../core/burnished-ice.js';
import { angleToBroom, weightToSpeed } from '../core/shot-solver.js';
import { StoneWorld, createStone } from '../core/stone-physics.js';
import { SweepCrew } from './sweep-crew.js';

/**
 * Ice as earlier stones left it. Each throw is really played on fresh ice, swept by a crew that
 * tires, and taken off again; only the polish stays, a little of it lost after every stone.
 */
export function playIceHistory(throws) {
  const ice = new BurnishedIce();
  for (const { weight, broomY, turn, sweepFromX } of throws) {
    const world = new StoneWorld([], ice);
    const crew = new SweepCrew();
    const stone = createStone('earlier', 'red', 0, 0);
    world.deliver(stone, { speed: weightToSpeed(weight), aimAngle: angleToBroom(broomY), turn });
    while (world.isMoving) world.step(crew.work(stone.x > sweepFromX, stone));
    ice.settle();
  }
  return ice;
}
