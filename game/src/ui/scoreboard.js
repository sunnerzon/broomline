const TEAM_NAMES = { red: 'Red (you)', yellow: 'Yellow' };

/** Writes end, hammer, line score and stones left; rebuilt only when something changed. */
export class Scoreboard {
  constructor(element) {
    this.element = element;
    this.shown = '';
  }

  update(match) {
    const html = `<strong>${endLabel(match)}</strong>${lineScoreTable(match)}`;
    if (html === this.shown) return;
    this.shown = html;
    this.element.innerHTML = html;
  }
}

export function endLabel(match) {
  return match.isExtraEnd ? 'Extra end' : `End ${match.end} of ${match.ends}`;
}

export function lineScoreTable(match) {
  const columns = Math.max(match.ends, match.end);
  const numbers = Array.from({ length: columns }, (_, i) => i + 1);
  const rows = ['red', 'yellow'].map((team) => {
    const cells = numbers.map((end) => {
      const played = match.lineScore.find((entry) => entry.end === end);
      if (!played) return '<td></td>';
      return `<td>${played.team === team ? played.points : 0}</td>`;
    });
    const hammer = match.hammer === team ? 'hammer' : '';
    return `<tr><th scope="row">${TEAM_NAMES[team]}</th>${cells.join('')}<td><b>${match.score[team]}</b></td>`
      + `<td>${hammer}</td><td>${match.stonesLeft(team)} left</td></tr>`;
  });
  const heads = numbers.map((end) => `<th>${end > match.ends ? 'X' : end}</th>`).join('');
  return `<table><tr><th></th>${heads}<th>Total</th><th></th><th>Stones</th></tr>${rows.join('')}</table>`;
}
