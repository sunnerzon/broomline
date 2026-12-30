import { setText } from './set-text.js';
import { TEAM_NAMES, teamMark } from './team-badge.js';

const byId = (id) => document.getElementById(id);

/** Writes line score, hammer, stones left, end and match score from the match itself. */
export class Scoreboard {
  constructor() {
    this.lineScore = byId('line-score');
    this.shown = '';
  }

  update(match, phaseName, goal = null) {
    const html = lineScoreTable(match, { detailed: true });
    if (html !== this.shown) {
      this.shown = html;
      this.lineScore.innerHTML = html;
    }
    setText(byId('end-label'), goal ? `${endLabel(match)} • Goal: ${goal}` : endLabel(match));
    setText(byId('phase-label'), phaseName);
    setText(byId('big-score'), `${match.score.red}:${match.score.yellow}`);
  }
}

export const endLabel = (match) => (match.isExtraEnd ? `Extra end ${match.end - match.ends}` : `End ${match.end} / ${match.ends}`);

/** One row a side: a dash until an end is played, then its points. */
export function lineScoreTable(match, { detailed = false } = {}) {
  const ends = Array.from({ length: Math.max(match.ends, match.end) }, (_, i) => i + 1);
  const heads = ends.map((end) => `<th>${end > match.ends ? `X${end - match.ends}` : end}</th>`).join('');
  const rows = ['red', 'yellow'].map((team) => {
    const cells = ends.map((end) => {
      const played = match.lineScore.find((entry) => entry.end === end);
      return `<td>${played ? (played.team === team ? played.points : 0) : '–'}</td>`;
    }).join('');
    const holder = match.hammerNext === team ? `<span class="hammer-badge ${team}">HAMMER</span>` : '';
    const details = detailed ? `<td class="hammer">${holder}</td><td class="left">${match.stonesLeft(team)}</td>` : '';
    const name = `${TEAM_NAMES[team]}${detailed && team === 'red' ? ' (you)' : ''}`;
    return `<tr><th scope="row" class="${team}">${teamMark(team)} ${name}</th>${cells}<td class="total">${match.score[team]}</td>${details}</tr>`;
  }).join('');
  const width = detailed && ends.length > 5 ? ' style="--end-width:27px"' : '';
  return `<table class="line-score"${width}><thead><tr><th>${detailed ? 'Team' : 'Line score'}</th>${heads}<th class="total">Total</th>`
    + `${detailed ? '<th class="hammer">Hammer</th><th class="left">Left</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>`;
}
