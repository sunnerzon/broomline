/** The names and marks the interface shows; the rules call the second side `yellow`. */
export const TEAM_NAMES = { red: 'Red', yellow: 'Gold' };

const MARKS = {
  red: '<path d="M10 3.5 5 8l5 4.5" fill="none" stroke="#fff" stroke-width="2"/>',
  yellow: '<path d="M6 4v8M10 4v8" stroke="#1c2430" stroke-width="2"/>',
};
const FILLS = { red: '#f24f43', yellow: '#ffbf3f' };

export const teamMark = (team) => '<svg class="team-mark" viewBox="0 0 16 16" aria-hidden="true">'
  + `<circle cx="8" cy="8" r="7.6" fill="${FILLS[team]}"/>${MARKS[team]}</svg>`;
