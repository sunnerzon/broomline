import { nearestStones } from '../play/same-throw.js';
import { distanceWords, iceName, takeoutName } from './messages.js';
import { TEAM_NAMES } from './team-badge.js';

/** The count, told large beside the house while the stones are still being looked at. */
export class ResultBanner {
  constructor() {
    this.element = document.getElementById('result-banner');
    this.shown = '';
  }

  /** Only ever filled from a finished count; `decisive` is a last stone, which also tells the score it led to. */
  update(match, { visible, heading, tellIce, decisive }) {
    this.element.hidden = !visible;
    if (!visible) return;
    const { team, points, level } = match.result;
    const takeout = decisive && takeoutName(match);
    const { red, yellow } = distanceWords(nearestStones(match.world.stones));
    const html = `<strong>${takeout || heading}</strong>
      <b>${team ? `${TEAM_NAMES[team]} +${points}` : 'Blank'}</b>
      <span>${takeout ? finalScore(match) : tellIce ? iceName(match) : 'The count'}</span>
      <em>${red} ${level ? 'level with' : '•'} ${yellow}</em>`;
    this.element.className = `${team ?? 'blank'}${takeout ? ' takeout' : ''}`;
    if (html !== this.shown) this.element.innerHTML = html;
    this.shown = html;
  }
}

const finalScore = ({ score, winner }) => `<i>${score.red}:${score.yellow}</i> ${winner ? `${TEAM_NAMES[winner]} wins` : score.red === score.yellow ? 'Tied' : ''}`;
