import { endLabel, lineScoreTable } from './scoreboard.js';
import { TEAM_NAMES, teamMark } from './team-badge.js';

const RIVAL_CALLS = {
  draw: ['Gold calls a draw', 'A stone to rest in the rings.'],
  guard: ['Gold calls a guard', 'A stone to rest in front of the house.'],
  takeout: ['Gold calls a take-out', 'A hard stone to remove one of yours.'],
};

export const CUES = {
  aim: (match, challenge) => (challenge ? challengeAim(challenge) : [`Your stone · ${match.end === match.ends ? 'final end' : endLabel(match)}`, 'Move broom • drag left for weight • release to throw']),
  slide: (final) => ['Hold space to sweep', final ? 'Sweep to carry the final stone further and straighter.' : 'Brushing carries the stone further and straighter.'],
  spent: ['Sweepers are spent', 'Brooms stay up until the next stone.'],
  rivalThinking: ['Gold to throw', 'Their skip is reading the ice.'],
  rivalCall: (plan) => RIVAL_CALLS[plan.kind],
  guardRestored: ['Free guard zone', 'Too early to remove a guard: it goes back, the thrown stone comes off.'],
  counting: ['Counting the end', 'Only stones closer than the rival’s best stone score.'],
};

function challengeAim({ history, name, hint, goal }) {
  return history.length
    ? ['Read the ice • then aim', 'Polished ice remembers earlier sweeps. Dashed line = current aim.']
    : [`${name} • ${goal}`, `${hint} One stone, no reply.`];
}

/** The words beside the match score, from the state of play. */
export function phaseName({ match, sweepState, isOpening, challenge, cardOpen, playerThrows }) {
  if (challenge && cardOpen && match.phase === 'ready') return 'Challenge • preview';
  if (challenge && match.result) return 'Challenge • result';
  if (match.phase === 'finished') return 'Match complete';
  if (match.phase === 'endScored') return 'End complete';
  if (sweepState === 'rival-sweeping') return 'Gold sweeping';
  if (sweepState === 'rival-stone') return 'Gold stone';
  if (sweepState === 'spent') return 'Sweepers spent';
  if (sweepState !== 'idle') return match.isFinalStone ? 'Final stone • sweep' : 'Sweep the stone';
  if (cardOpen && isOpening) return 'Last stone';
  if (match.isFinalStone && playerThrows) return 'Final stone • aim';
  return playerThrows ? 'Aim & release' : 'Gold to throw';
}

export const openingCard = {
  label: 'Last stone',
  body: `<p class="eyebrow">Broomline / Last stone</p>
    <h1>You trail 1:2</h1>
    <p class="stakes red">Red has hammer · Final end</p>
    <div class="option"><b>Draw +1</b><span class="cyan">Tie 2:2 → extra end</span></div>
    <div class="option"><b>Take-out +2</b><span class="red">Win 3:2</span></div>
    <p class="muted">Miss and Gold wins.</p>
    <p>Mouse aim • pull left, release to throw • Q/E turn</p>
    <p>Arrow keys fine-adjust • ENTER deliver • hold SPACE sweep</p>`,
};

const scoreLine = (score) => `<span class="score">${score.red} : ${score.yellow}</span>`;

export function endCard(match) {
  const { result, hammerNext } = match;
  const level = match.score.red === match.score.yellow;
  const title = result.team ? `${TEAM_NAMES[result.team]} scores ${result.points}` : 'No points';
  const note = result.team
    ? `${result.points === 1 ? 'The counting stone is' : `The ${result.points} counting stones are`} ringed in the house.`
    : result.level ? 'The two closest stones measure level: a blank end.' : 'No stone is left in the house: a blank end.';
  return {
    label: title,
    body: `<p class="eyebrow">${endLabel(match).replace(' / ', ' of ')} · ${result.team ? 'Complete' : 'Blank end'}</p>
      <h1>${title}</h1>
      <span class="score-label">${level ? 'Match level' : 'Red / Gold'}</span>
      <div class="score-row">${scoreLine(match.score)}
        <span class="hammer-line ${hammerNext}">${teamMark(hammerNext)}${TEAM_NAMES[hammerNext]} ${result.team ? 'takes' : 'keeps'} hammer</span></div>
      <p>${note}</p>`,
  };
}

/** What the stones say about a challenge: solved, or what it still asks for. */
export function challengeCard(match, challenge, solved, progress, total) {
  const { result } = match;
  const scored = result.team ? `${TEAM_NAMES[result.team]} scores ${result.points}` : 'No points';
  const title = solved ? 'Solved' : 'Not this time';
  return {
    label: `${challenge.name}: ${title}`,
    body: `<p class="eyebrow">Challenge / ${challenge.name}</p>
      <h1 class="${solved ? 'cyan' : ''}">${title}</h1>
      <span class="score-label">${scored}</span>
      <div class="score-row">${scoreLine(match.score)}<span class="hammer-line cyan">${progress.count} of ${total} complete</span></div>
      <p>${solved ? 'The counting stones are ringed in the house.' : `The goal: ${challenge.task}`}</p>`,
  };
}

export function finalCard(match) {
  const { winner } = match;
  const title = winner === 'red' ? 'You win' : 'Gold wins';
  return {
    label: title,
    body: `<p class="eyebrow">Match complete</p>
      <h1 class="${winner}">${title}</h1>
      <span class="score-label">Red / Gold</span>
      <div class="score-row">${scoreLine(match.score)}</div>
      <div class="table-frame">${lineScoreTable(match)}</div>`,
  };
}
