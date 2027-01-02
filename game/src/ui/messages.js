import { endLabel, lineScoreTable } from './scoreboard.js';
import { TEAM_NAMES, teamMark } from './team-badge.js';
import { distanceToTee } from '../core/sheet.js';
import { STEP } from '../core/stone-physics.js';

const RIVAL_CALLS = {
  draw: ['Gold calls a draw', 'A stone to rest in the rings.'],
  guard: ['Gold calls a guard', 'A stone to rest in front of the house.'],
  takeout: ['Gold calls a take-out', 'A hard stone to remove one of yours.'],
};

/** What each of two compared runs is called. */
export const WAY_NAMES = { polished: 'Polished ice', fresh: 'Fresh ice', early: 'Swept early', late: 'Swept late' };

const sameThrowOnIce = (ice) => [`Same throw • ${ice} ice`, `Same broom, weight, turn and sweeping${ice === 'fresh' ? '. No polish.' : ', same polish.'}`];

export const CUES = {
  aim: (match, challenge) => (challenge ? challengeAim(match, challenge) : ['Your stone • aim', 'Move the broom, pull left for weight, let go to throw.']),
  slide: (final, name) => [final ? `Last stone • ${name}` : 'Hold space to sweep', final ? 'Hold SPACE: further and straighter.' : 'It runs further and straighter.'],
  spent: ['Sweepers are spent', 'Brooms stay up until the next stone.'],
  rivalThinking: ['Gold to throw', 'Their skip is reading the ice.'],
  rivalCall: (plan) => RIVAL_CALLS[plan.kind],
  sameThrow: (way) => (way === 'early' || way === 'late' ? [`Same throw • swept ${way}`, 'Same broom, weight and turn, as long a sweep. Only its start moves.'] : sameThrowOnIce(way)),
  guardRestored: ['Free guard zone', 'Too early to remove a guard: it goes back, the thrown stone comes off.'],
  counting: ['Counting the end', 'Stones closer than the rival’s best one score.'],
};

const PLAYER_STONES = (challenge) => Math.ceil((challenge.toCome ?? 1) / 2);

/** Which of red's own stones this is, counting the one being aimed or running. */
export function stoneNumber(match, challenge) {
  const left = match.stonesLeft('red') + (match.phase === 'sliding' ? 1 : 0);
  return Math.min(PLAYER_STONES(challenge), PLAYER_STONES(challenge) - left + 1);
}

function challengeAim(match, challenge) {
  if (challenge.playsOn) return ['Last stone of the end • your call', 'One point now, or a blank end to keep the hammer.'];
  if (PLAYER_STONES(challenge) === 1) {
    return challenge.history.length
      ? [`Read the ice • ${challenge.goal}`, 'The shining lane is polished: stones run on, and straighter.']
      : [`${challenge.name} • ${challenge.goal}`, challenge.advice ?? `${challenge.hint} One stone, no reply.`];
  }
  if (challenge.aims) return challenge.aims[stoneNumber(match, challenge) - 1](match);
  return stoneNumber(match, challenge) === 1
    ? ['Stone 1 of 2 • Make a lane', 'Swept ice stays polished for your last stone.']
    : ['Stone 2 of 2 • Score +1', 'Your own lane still shines. Lie closer than gold.'];
}

export const resultName = ({ team, points }) => (team ? `${TEAM_NAMES[team]} scores ${points}` : 'No points');

/** What the last stone really ran on, measured under it as it went. */
export const iceName = ({ lastThrow }) => (lastThrow.polishedMetres > 1 ? 'Polished ice' : 'Fresh ice');

function lastStoneReport(match) {
  const metres = (stone) => `${distanceToTee(stone).toFixed(2)} m`;
  const { stones } = match.world;
  const last = stones.find((stone) => stone.id === match.lastThrownId);
  const gold = stones.filter((stone) => stone.team === 'yellow').sort((a, b) => distanceToTee(a) - distanceToTee(b))[0];
  return `${last ? `Last stone: ${metres(last)} from the tee.` : 'Last stone left play.'}${gold ? ` Best gold: ${metres(gold)}.` : ''}`;
}

/**
 * Each side's closest stone in metres, one beside the other. Two that only look alike when rounded
 * are told to the millimetre; whether they are really level is the count's to say.
 */
export function distanceWords({ red, yellow }) {
  const alike = red !== yellow && Number.isFinite(red) && red.toFixed(2) === yellow.toFixed(2);
  const metres = (distance) => (Number.isFinite(distance) ? `${distance.toFixed(alike ? 3 : 2)} m` : '–');
  return { red: `Red ${metres(red)}`, yellow: `Gold ${metres(yellow)}` };
}

const TAKEOUTS = [null, 'Take-out', 'Double takeout', 'Triple takeout'];

/** What the last throw did, from the rival stones that were in play before it and are not now. */
export function takeoutName({ lastThrow, lastThrownId, world: { stones } }) {
  const thrower = lastThrownId.startsWith('red') ? 'red' : 'yellow';
  const gone = lastThrow.before.filter((stone) => stone.team !== thrower && !stones.some(({ id }) => id === stone.id)).length;
  return TAKEOUTS[Math.min(gone, 3)];
}

/** The words beside the match score, from the state of play. */
export function phaseName({ match, sweepState, isOpening, challenge, comparing, cardOpen, playerThrows }) {
  if (challenge && cardOpen && match.phase === 'ready') return 'Challenge • preview';
  if (challenge && !challenge.playsOn && match.result) return `${iceName(match)} • ${match.result.team ? `${TEAM_NAMES[match.result.team]} ${match.result.points}` : 'blank'}`;
  if (comparing) return `Same throw • ${WAY_NAMES[comparing].toLowerCase()}`;
  if (match.phase === 'finished') return 'Match complete';
  if (match.phase === 'endScored') return 'End complete';
  if (sweepState === 'rival-sweeping') return 'Gold sweeping';
  if (sweepState === 'rival-stone') return 'Gold stone';
  if (sweepState === 'spent') return 'Sweepers spent';
  const which = challenge && PLAYER_STONES(challenge) > 1 ? `Stone ${stoneNumber(match, challenge)} of 2` : null;
  if (which && sweepState !== 'idle') return `${which} • sweep`;
  if (which && playerThrows) return `${which} • aim`;
  if (sweepState !== 'idle') return match.isFinalStone ? 'Final stone • sweep' : 'Sweep the stone';
  if (challenge?.playsOn && playerThrows) return 'Score or blank • aim';
  if (cardOpen && isOpening) return 'Last stone';
  if (match.isFinalStone && playerThrows) return 'Final stone • aim';
  return playerThrows ? 'Aim & release' : 'Gold to throw';
}

const OPENING_CHOICES = [{ name: 'Draw +1', note: 'Extra end' }, { name: 'Take-out +2', note: 'Win the match' }];

/** The two choices before a stone: the opening's, or a challenge's routes for this stone. */
export const choicesFor = (match, challenge) => (challenge?.playsOn ? ['One point, or the hammer?', challenge.routes[0]] : challenge
  ? [`Goal: ${challenge.goal} • two ways`, challenge.routes[stoneNumber(match, challenge) - 1]]
  : ['Last stone decision', OPENING_CHOICES]);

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

export function endCard(match, comment = null) {
  const { result, hammerNext } = match;
  const level = match.score.red === match.score.yellow;
  const title = result.team ? `${TEAM_NAMES[result.team]} scores ${result.points}` : 'No points';
  const note = comment ?? (result.team
    ? `${result.points === 1 ? 'The counting stone is' : `The ${result.points} counting stones are`} ringed in the house.`
    : result.level ? 'The two closest stones measure level: a blank end.' : 'No stone is left in the house: a blank end.');
  return {
    label: title,
    body: `<p class="eyebrow">${endLabel(match).replace(' / ', ' of ')} · ${result.team ? 'Complete' : 'Blank end'}</p>
      <h1>${title}</h1>
      <span class="score-label">${level ? 'Match level' : 'Red / Gold'}</span>
      <div class="score-row">${scoreLine(match.score)}
        <span class="hammer-line ${hammerNext}">${teamMark(hammerNext)}${TEAM_NAMES[hammerNext]} ${result.team ? 'takes' : 'keeps'} hammer</span></div>
      <p>${note}</p>
      <div class="table-frame">${lineScoreTable(match)}</div>`,
  };
}

/** The end a challenge plays on from: what it left red with for the final end. */
export function playOnCard(match) {
  const lead = match.score.red - match.score.yellow;
  const standing = lead ? `${TEAM_NAMES[lead > 0 ? 'red' : 'yellow']} leads by ${Math.abs(lead)}` : 'The match is level';
  return endCard(match, `${standing}. ${TEAM_NAMES[match.hammerNext]} throws last in the final end.`);
}

/** A goal of several parts: each with what was really measured, and plainly which one is missing. */
const conditionList = (match, challenge) => `<ul class="conditions">${challenge.conditions(match)
  .map(({ met, text, need }) => `<li class="${met ? 'met' : 'missed'}"><b>${met ? 'Done' : 'Missed'}</b> ${text} <span>${need}</span></li>`).join('')}</ul>`;

/** What the stones say about a challenge: solved, or what it still asks for. */
export function challengeCard(match, challenge, solved, progress, total) {
  const title = solved ? 'Solved' : 'Not this time';
  const facts = challenge.playsOn ? `<div class="table-frame">${lineScoreTable(match)}</div>` : challenge.conditions ? conditionList(match, challenge) : '';
  return {
    label: `${challenge.name}: ${title}`,
    body: `<p class="eyebrow">Challenge / ${challenge.name}</p>
      <h1 class="${solved ? 'cyan' : ''}">${title}</h1>
      <span class="score-label">${challenge.playsOn ? (match.isExtraEnd ? 'Extra end' : 'Final end') : iceName(match)} • ${resultName(match.result)}</span>
      <div class="score-row">${scoreLine(match.score)}<span class="hammer-line cyan">${progress.count} of ${total} complete</span></div>
      ${facts || `<p>${solved ? lastStoneReport(match) : `The goal: ${challenge.task}`}</p>`}`,
  };
}

const secondsSwept = ({ steps }) => `${(steps * STEP).toFixed(1)} s`;

/** How long two compared runs were swept: one figure when it was exactly as long, else each its own. */
export const sweptWords = ({ early, late }) => (early.sweep.steps === late.sweep.steps
  ? { same: true, text: `${secondsSwept(early.sweep)} of sweeping both times` }
  : { same: false, text: `${early.sweep.steps ? `swept ${secondsSwept(early.sweep)} early` : 'never swept early'}, ${late.sweep.steps ? `${secondsSwept(late.sweep)} late` : 'never swept late: it stopped first'}` });

/** The same throw both ways, on two kinds of ice or swept at two times, each with the count it really led to. */
export function comparisonCard(runs) {
  const [[one, first], [two, second]] = Object.entries(runs);
  const timing = one === 'early';
  const same = first.result.team === second.result.team && first.result.points === second.result.points;
  const row = (way, { result }) => `<div class="option"><b>${timing ? WAY_NAMES[way] : WAY_NAMES[way].replace(' ice', '')}</b><span class="${result.team ?? ''}">${resultName(result)}</span></div>`;
  return {
    label: timing ? 'The same throw swept at two times' : 'The same throw on two kinds of ice',
    body: `<p class="eyebrow">Same throw, ${timing ? 'two times to sweep' : 'two kinds of ice'}</p>
      <h1>${same ? 'Same count' : timing ? 'The timing decided' : 'The ice decided'}</h1>
      ${row(one, first)}
      ${row(two, second)}
      <p>${timing ? `Same stones, broom, weight and turn; ${sweptWords(runs).text}.` : 'Same stones, broom, weight, turn and sweeping. Only the polish is gone.'}</p>`,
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
