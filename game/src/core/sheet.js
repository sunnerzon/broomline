// Sheet geometry in metres. The origin is the centre of the scoring house (the tee).
// +x runs with the delivery, +y is to the thrower's right (down on screen).
export const STONE_RADIUS = 0.145;
export const SIDE_LINE = 2.375;
export const BACK_LINE = 1.829;
export const HOG_LINE = -6.401;
export const RELEASE_LINE = -28.346;
export const NEAR_TEE = -34.747;
export const HACK = -38.405;
export const SHEET_START = -40.2;
export const SHEET_END = 3.4;
export const RING_RADII = { twelve: 1.829, eight: 1.219, four: 0.61, button: 0.152 };

export const TEAMS = ['red', 'yellow'];
export const otherTeam = (team) => (team === 'red' ? 'yellow' : 'red');
export const distanceToTee = (stone) => Math.hypot(stone.x, stone.y);
export const isInHouse = (stone) => distanceToTee(stone) <= RING_RADII.twelve + STONE_RADIUS;

/** A guard the free guard zone protects: in play, short of the tee and outside the house. */
export const isProtectedGuard = (stone) => stone.x < 0 && !isInHouse(stone);
