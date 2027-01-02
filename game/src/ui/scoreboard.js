import { setText } from './set-text.js';
import { TEAM_NAMES, teamMark } from './team-badge.js';

const byId = (id) => document.getElementById(id);

/** The top bar: end, score, stones left and hammer, all read from the match itself. */
export class Scoreboard {
  constructor() {
    this.lineScore = byId('line-score');
    this.shown = new Map();
  }

  update(match, phaseName, { full = false, title = '', call = '' } = {}) {
    this.lineScore.hidden = !full;
    if (full) this.write(this.lineScore, `${title && `<h2>${title}</h2>`}${lineScoreTable(match)}${call && `<p>${call}</p>`}`);
    setText(byId('end-label'), endLabel(match).replaceAll(' / ', '/').replace('Extra end', 'Extra'));
    setText(byId('phase-label'), phaseName);
    setText(byId('big-score'), `${match.score.red}:${match.score.yellow}`);
    const holder = match.hammerNext;
    byId('hammer').className = `chip ${holder}`;
    setText(byId('hammer-name'), `Hammer ${TEAM_NAMES[holder]}`);
    for (const [id, team] of [['red-left', 'red'], ['gold-left', 'yellow']]) {
      const left = match.stonesLeft(team);
      const label = `${left} ${left === 1 ? 'stone' : 'stones'} left`;
      const element = byId(id);
      if (element.title === label) continue;
      element.title = label;
      element.setAttribute('aria-label', label);
      this.write(element, '<u></u>'.repeat(left));
    }
  }

  write(element, html) {
    if (this.shown.get(element) === html) return;
    this.shown.set(element, html);
    element.innerHTML = html;
  }
}

export const endLabel = (match) => (match.isExtraEnd ? `Extra end ${match.end - match.ends}` : `End ${match.end} / ${match.ends}`);

/** One row a side: a dash until an end is played, then its points. */
export function lineScoreTable(match) {
  const ends = Array.from({ length: Math.max(match.ends, match.end) }, (_, i) => i + 1);
  const heads = ends.map((end) => `<th${end === match.end && !match.result ? ' class="now"' : ''}>${end > match.ends ? `X${end - match.ends}` : end}</th>`).join('');
  const rows = ['red', 'yellow'].map((team) => {
    const cells = ends.map((end) => {
      const played = match.lineScore.find((entry) => entry.end === end);
      return `<td>${played ? (played.team === team ? played.points : 0) : '–'}</td>`;
    }).join('');
    return `<tr><th scope="row" class="${team}">${teamMark(team)} ${TEAM_NAMES[team]}</th>${cells}<td class="total">${match.score[team]}</td></tr>`;
  }).join('');
  return `<table class="line-score"><thead><tr><th>Line score</th>${heads}<th class="total">Total</th></tr></thead><tbody>${rows}</tbody></table>`;
}
