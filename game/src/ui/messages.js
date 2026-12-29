import { lineScoreTable } from './scoreboard.js';

const SHOT_WORDS = { draw: 'a draw', guard: 'a guard', takeout: 'a take-out' };
const TEAM = { red: 'Red', yellow: 'Yellow' };
const times = (points) => (points === 1 ? '1 point' : `${points} points`);

export const describeRivalCall = (plan) => `Yellow calls ${SHOT_WORDS[plan.kind]}`;

export const openingBrief = {
  title: 'Last stone. You trail 1–2.',
  body: `<p>You are Red, it is the final end and you hold the hammer.</p>
    <ul><li><b>Draw</b> round the guard, closer to the centre than Yellow: 1 point, tied, extra end.</li>
    <li><b>Take out</b> Yellow's shot stone and stay: 2 points and the match.</li>
    <li>Miss, and Yellow wins.</li></ul>
    <p>Move the mouse to place the broom. Press and pull left for weight, let go to throw. Right-click or T changes the turn.
    Hold Space or SWEEP while it slides: it runs further and straighter.</p>
    <p>Keys: ↑ ↓ broom, ← → weight, Q E turn, Enter throw, Space sweep, F faster, M sound.</p>`,
};

export function endReport(match, result) {
  if (!result.team) return { title: 'Blank end', body: `<p>${TEAM[match.hammer]} keeps the hammer.</p>` };
  const rival = result.team === 'red' ? 'Yellow' : 'Red';
  return {
    title: `${TEAM[result.team]} scores ${times(result.points)}`,
    body: `<p>${match.score.red === match.score.yellow ? 'The match is level' : `Red ${match.score.red}, Yellow ${match.score.yellow}`}. ${rival} takes the hammer.</p>`,
  };
}

export function finalReport(match) {
  return {
    title: match.winner === 'red' ? 'You win' : 'Yellow wins',
    body: `<p>Red ${match.score.red}, Yellow ${match.score.yellow}.</p>${lineScoreTable(match)}`,
  };
}
