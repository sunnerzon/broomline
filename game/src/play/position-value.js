import { RING_RADII, STONE_RADIUS, distanceToTee, isInHouse, otherTeam } from '../core/sheet.js';
import { nextHammer, scoreEnd } from '../core/curling-rules.js';

const HAMMER_WORTH = 0.65; // points the last stone of an end is worth to its owner

/** How much a finished end is worth to `team`, with the match situation in mind. */
export function finishedEndValue(result, team, match) {
  const signed = result.team === null ? 0 : result.team === team ? result.points : -result.points;
  const margin = match.score[team] - match.score[otherTeam(team)] + signed;
  if (match.end >= match.ends) return margin === 0 ? (nextHammer(match.hammer, result) === team ? 0.8 : -0.8) : Math.sign(margin) * 6 + signed * 0.05;
  const keepsHammer = nextHammer(match.hammer, result) === team ? HAMMER_WORTH : -HAMMER_WORTH;
  return signed + keepsHammer;
}

function isCovered(stone, stones) {
  return stones.some((other) => other !== stone && other.inPlay && other.x < stone.x - 0.6
    && Math.abs(other.y - stone.y) < STONE_RADIUS * 2.2);
}

/** Values stones at rest for `team` while stones are still to come. */
export function openEndValue(stones, team, match, stonesToCome) {
  const live = stones.filter((s) => s.inPlay);
  const { counting, points, team: leader } = scoreEnd(live);
  const rivalThrowsLast = match.hammer !== team;
  let value = 0;
  for (const stone of live) {
    const side = stone.team === team ? 1 : -1;
    const covered = isCovered(stone, live);
    if (isInHouse(stone)) {
      const closeness = 1 - distanceToTee(stone) / (RING_RADII.twelve + STONE_RADIUS);
      value += side * (0.18 + 0.4 * closeness) * (covered ? 1.7 : 0.8 - Math.min(0.45, stonesToCome * 0.07));
    } else if (stone.x < 0 && Math.abs(stone.y) < 0.6) {
      // Centre guards help the side without the hammer; clutter also helps whoever trails.
      value += side * 0.12 + (rivalThrowsLast ? 0.14 : -0.14);
    }
  }
  if (leader) {
    const exposed = live.filter((s) => counting.includes(s.id) && !isCovered(s, live)).length;
    const holds = (points - exposed * 0.4) * (1 - Math.min(0.8, stonesToCome * 0.12));
    value += (leader === team ? 1 : -1) * holds;
  }
  const lead = match.score[team] - match.score[otherTeam(team)];
  const lateness = match.end / match.ends;
  value -= Math.sign(lead) * Math.min(3, Math.abs(lead)) * lateness * live.length * 0.05;
  return value;
}
