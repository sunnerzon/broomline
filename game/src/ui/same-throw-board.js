import { HACK, RING_RADII, isInHouse } from '../core/sheet.js';
import { weightForSpeed } from '../core/shot-solver.js';
import { STEP } from '../core/stone-physics.js';
import { ROUTES } from '../play/call-your-contact.js';
import { WAY_NAMES, distanceWords, sweptWords } from './messages.js';
import { TEAM_NAMES } from './team-badge.js';

/**
 * The lettering over the two halves of a compared throw: what was thrown, and for each run its own
 * count, match score and hammer. On two kinds of ice it tells the measured distances; swept at two
 * times it tells the stone that was hit, and shows on a small sheet where the brooms were down.
 * Enter, Escape or the button leads back.
 */
export class SameThrowBoard {
  constructor() {
    this.element = document.getElementById('same-throw');
    this.element.addEventListener('close', () => this.onClose?.());
  }

  /** `runs` by name, left then right: polished and fresh, or early and late. */
  open(runs, onClose) {
    this.onClose = onClose;
    const [{ shot }] = Object.values(runs);
    const called = 'direct' in runs;
    const timing = called || 'early' in runs;
    const { title, same, note } = called ? calledWords(runs) : timing ? timingWords(runs) : ICE_WORDS;
    this.element.setAttribute('aria-label', called ? 'Your two routes' : timing ? 'The same throw swept at two times' : 'The same throw on two kinds of ice');
    this.element.classList.toggle('timing', timing);
    this.element.classList.toggle('called', called);
    this.element.innerHTML = `<header><strong>${title}</strong>
        <span>Weight ${Math.round(weightForSpeed(shot.speed) * 100)} • ${shot.turn > 0 ? 'Clockwise' : 'Counter-clockwise'} • ${same}</span></header>
      ${Object.entries(runs).map(([way, run]) => plates(way, run, timing)).join('')}
      <footer><span>${note}</span>
        <button type="button" autofocus><b>${called ? 'Back to the calls' : 'Back to the result'}</b><small>Enter</small></button></footer>`;
    this.element.querySelector('button').addEventListener('click', () => this.element.close());
    this.element.showModal();
  }

  get isOpen() {
    return this.element.open;
  }
}

const ICE_WORDS = {
  title: 'Same throw',
  same: 'Same broom, same sweeping',
  note: 'Only the ice is different. The dashed circle runs through gold’s best stone.',
};

function timingWords(runs) {
  const { same, text } = sweptWords(runs);
  return {
    title: same && runs.early.sweep.steps ? 'Same throw. Same sweep.' : 'Same throw',
    same: `Same broom • ${same ? text.replace('of sweeping both times', 'each') : text}`,
    note: 'Only the start of the sweep differs. Blue: brooms down, in metres from the tee and the stone’s own seconds.',
  };
}

const calledWords = ({ direct, wick }) => ({
  title: 'One throw. Two contacts.',
  same: direct.result.points === wick.result.points ? 'Both mastered • same count' : 'Both mastered',
  note: 'Your own two throws: same weight, broom and turn. Numbers: the stones it met, in order. Blue: brooms down.',
});

function plates(way, run, timing) {
  const { result: { team, points, level }, nearest, score, hammer, winner } = run;
  const distances = distanceWords(nearest);
  const metres = (side) => `<i class="${side}">${distances[side].replace(' m', '<u> m</u>')}</i>`;
  const count = team ? `${TEAM_NAMES[team]} +${points}` : 'Blank';
  const route = ROUTES[way]; // the contact is what differs, so it is told largest
  const told = route ? `<i class="${team}">${count}</i>` : timing ? hitWords(run) : `${metres('red')} <span>${level ? 'level' : '•'}</span> ${metres('yellow')}`;
  return `<section data-way="${way}">${timing ? lane(run) : ''}
    <h2><span>${route?.name ?? WAY_NAMES[way]}</span><b class="${route?.first ?? team ?? 'blank'}">${route?.told ?? count}</b></h2>
    <p><em>${told}</em>
      <span><b>${score.red}:${score.yellow}</b> ${winner ? `${TEAM_NAMES[winner]} wins` : 'Extra end'}</span>
      <span class="chip ${hammer}"><i>Hammer ${TEAM_NAMES[hammer]}</i></span></p>
  </section>`;
}

/** The first stone it ran into, named by its side and by where it lay before the throw. */
function hitWords({ met: [first], struck }) {
  if (!first) return 'Hits nothing';
  const { team, points: [{ x, y }] } = struck.find(({ id }) => id === first);
  const place = isInHouse({ x, y }) ? 'in the house' : 'guard';
  return `Hits <i class="${team}">${TEAM_NAMES[team]}</i> ${place}`;
}

const SHEET = { left: HACK, right: RING_RADII.twelve + 0.3 };
const along = (x) => (x - SHEET.left) / (SHEET.right - SHEET.left) * 100;

/** The whole sheet in small: where the brooms went down and came up, and the way to the house. */
function lane({ sweep: { from, to, steps } }) {
  const house = `<i class="house" style="left:${along(-RING_RADII.twelve)}%;width:${along(RING_RADII.twelve) - along(-RING_RADII.twelve)}%"></i>`;
  if (!steps) return `<div class="lane">${house}<span style="left:1.5%">Never swept</span></div>`;
  const seconds = `${(steps * STEP).toFixed(1)} s`;
  const narrow = along(to) - along(from) < 14;
  const middle = (along(from) + along(to)) / 2;
  const side = middle < 50 ? `left:${along(to) + 1.5}%` : `right:${101.5 - along(from)}%`;
  return `<div class="lane">${house}
    <b style="left:${along(from)}%;width:${along(to) - along(from)}%">${narrow ? '' : seconds}</b>
    <span style="${side}">${narrow ? `<em>${seconds}</em> ` : ''}${(-from).toFixed(1)} → ${(-to).toFixed(1)} m</span></div>`;
}
