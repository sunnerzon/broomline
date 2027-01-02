import { CHALLENGES } from '../play/challenges.js';
import { endLabel } from './scoreboard.js';

/**
 * The board of challenges: the list at the left, and at the right an open window on the ice,
 * where the chosen challenge really lies set out.
 */
export function pickerCard(selectedId, progress, match) {
  const chosen = CHALLENGES.find((challenge) => challenge.id === selectedId);
  const rows = CHALLENGES.map((challenge, index) => {
    const selected = challenge.id === selectedId;
    const solved = progress.isSolved(challenge.id);
    const state = [solved && 'Complete', selected && 'Selected'].filter(Boolean).join(' · ') || 'Not completed';
    return `<button type="button" class="challenge${selected ? ' selected' : ''}${solved ? ' solved' : ''}" data-challenge="${challenge.id}" aria-pressed="${selected}">
      <span>${index + 1}</span><b>${challenge.name}</b><i>${challenge.goal}</i><em>${state}</em></button>`;
  }).join('');
  return {
    label: 'Tactical challenges',
    board: true,
    body: `<div class="picker-head"><span>BROOMLINE</span><h1>Tactical challenges</h1><strong>${progress.count} of ${CHALLENGES.length} complete</strong></div>
      <div class="challenge-list">${rows}</div>
      <div class="preview"><p><b>${chosen.name}</b><span>${chosen.hint}</span><em>${endLabel(match)}<u><i class="red">Red</i> ${match.score.red}:${match.score.yellow} <i class="yellow">Gold</i></u></em></p></div>`,
  };
}

/** Mouse and arrow keys choose; the card's first action plays. */
export function bindPicker(element, selectedId, onSelect) {
  for (const row of element.querySelectorAll('[data-challenge]')) {
    row.addEventListener('click', () => onSelect(row.dataset.challenge));
  }
  element.onkeydown = (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || !element.querySelector('[data-challenge]')) return;
    event.preventDefault();
    const index = CHALLENGES.findIndex((challenge) => challenge.id === selectedId) + step;
    onSelect(CHALLENGES[(index + CHALLENGES.length) % CHALLENGES.length].id);
  };
}
