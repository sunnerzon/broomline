import { weightForSpeed } from '../core/shot-solver.js';
import { TEAM_NAMES } from './team-badge.js';

const ICE_NAMES = { polished: 'Polished ice', fresh: 'Fresh ice' };

/**
 * The lettering over the two halves of a compared throw: what was thrown, and for each ice its own
 * count, measured distances, match score and hammer. Enter, Escape or the button leads back.
 */
export class SameThrowBoard {
  constructor() {
    this.element = document.getElementById('same-throw');
    this.element.addEventListener('close', () => this.onClose?.());
  }

  open({ polished, fresh }, onClose) {
    this.onClose = onClose;
    const { shot } = polished;
    this.element.innerHTML = `<header><strong>Same throw</strong>
        <span>Weight ${Math.round(weightForSpeed(shot.speed) * 100)} • ${shot.turn > 0 ? 'Clockwise' : 'Counter-clockwise'} • Same broom, same sweeping</span></header>
      ${plates('polished', polished)}${plates('fresh', fresh)}
      <footer><span>Only the ice is different. The dashed circle runs through gold’s best stone.</span>
        <button type="button" autofocus><b>Back to the result</b><small>Enter</small></button></footer>`;
    this.element.querySelector('button').addEventListener('click', () => this.element.close());
    this.element.showModal();
  }

  get isOpen() {
    return this.element.open;
  }
}

function plates(ice, { result: { team, points }, nearest, score, hammer, winner }) {
  const closest = nearest.red <= nearest.yellow ? ['red', 'yellow'] : ['yellow', 'red'];
  const metres = (side) => `<i class="${side}">${TEAM_NAMES[side]} ${Number.isFinite(nearest[side]) ? `${nearest[side].toFixed(2)}<u> m</u>` : '–'}</i>`;
  return `<section data-ice="${ice}">
    <h2><span>${ICE_NAMES[ice]}</span><b class="${team ?? 'blank'}">${team ? `${TEAM_NAMES[team]} +${points}` : 'Blank'}</b></h2>
    <p><em>${closest.map(metres).join(' &lt; ')}</em>
      <span><b>${score.red}:${score.yellow}</b> ${winner ? `${TEAM_NAMES[winner]} wins` : 'Extra end'}</span>
      <span class="chip ${hammer}"><i>Hammer ${TEAM_NAMES[hammer]}</i></span></p>
  </section>`;
}
