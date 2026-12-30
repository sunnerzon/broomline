import { distanceToTee } from '../core/sheet.js';
import { iceName } from './messages.js';

/** The count, told large beside the house while the stones are still being looked at. */
export class ResultBanner {
  constructor() {
    this.element = document.getElementById('result-banner');
    this.shown = '';
  }

  update(match, { visible, heading, tellIce }) {
    this.element.hidden = !visible;
    if (!visible) return;
    const { team, points } = match.result;
    const html = `<strong>${heading}</strong><span>${tellIce ? iceName(match) : 'The count'}</span>
      <b>${team ? `${team === 'red' ? 'Red' : 'Gold'} +${points}` : 'Blank'}</b><em>${nearest(match)}</em>`;
    this.element.className = team ?? 'blank';
    if (html !== this.shown) this.element.innerHTML = html;
    this.shown = html;
  }
}

/** Each side's closest stone, measured from the tee as it lies. */
function nearest({ world }) {
  return [['red', 'Red'], ['yellow', 'Gold']].map(([team, name]) => {
    const distances = world.stones.filter((stone) => stone.team === team && stone.inPlay).map(distanceToTee);
    return `${name} ${distances.length ? `${Math.min(...distances).toFixed(2)} m` : '–'}`;
  }).join(' • ');
}
