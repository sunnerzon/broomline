const TAKE_OUT_SPEED = 1.1;   // m/s: slower stones are drawn, and the wide view tells more
const MOVE_IN_FROM = 5;       // metres before the hit
const IN_THE_WAY = 0.4;       // metres off the running line that still counts as in the way
const STAY_SECONDS = 1.3;     // after the hit, to see where the stones go

/** Chooses the camera's shot from what the stones are doing. It watches; it changes nothing. */
export class ShotDirector {
  constructor() {
    this.stay = 0;
    this.closeUp = null;
  }

  direct(camera, { stones, delivered, sliding, counted, cardOpen, preview, story }, dt) {
    if (story) {
      this.closeUp = null;
      camera.lookAtStory();
      return;
    }
    if (preview) {
      this.closeUp = null;
      camera.lookInto(preview);
      return;
    }
    if (!sliding || cardOpen) {
      this.closeUp = null;
      if (counted && !cardOpen) camera.lookAtCount();
      else camera.lookAtHouse();
      return;
    }
    const target = stoneAboutToBeHit(delivered, stones);
    if (target) {
      this.closeUp = { x: target.x, y: target.y };
      this.stay = STAY_SECONDS;
    } else if (this.closeUp && (this.stay -= dt) <= 0) this.closeUp = null;

    if (this.closeUp) camera.closeOn(this.closeUp);
    else if (delivered?.inPlay) camera.follow(delivered);
    else camera.lookAtHouse();
  }
}

/** The first stone straight ahead of a fast one, near enough to be met within a moment. */
function stoneAboutToBeHit(delivered, stones) {
  if (!delivered?.moving) return null; // after a first hit it may well be on its way to the next
  const speed = Math.hypot(delivered.vx, delivered.vy);
  if (speed < TAKE_OUT_SPEED) return null;
  const ahead = (stone) => ((stone.x - delivered.x) * delivered.vx + (stone.y - delivered.y) * delivered.vy) / speed;
  const aside = (stone) => Math.abs((stone.x - delivered.x) * delivered.vy - (stone.y - delivered.y) * delivered.vx) / speed;
  return stones
    .filter((stone) => stone !== delivered && stone.inPlay && ahead(stone) > 0 && ahead(stone) < MOVE_IN_FROM && aside(stone) < IN_THE_WAY)
    .sort((a, b) => ahead(a) - ahead(b))[0] ?? null;
}
