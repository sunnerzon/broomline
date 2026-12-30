import { CHALLENGES } from '../play/challenges.js';

/**
 * The list of challenges. Choosing one sets it out on the ice behind the card,
 * so what is seen on the right is the challenge itself.
 */
export function pickerCard(selectedId, progress) {
  const rows = CHALLENGES.map((challenge) => {
    const selected = challenge.id === selectedId;
    const solved = progress.isSolved(challenge.id);
    const state = [solved && 'Complete', selected && 'Selected'].filter(Boolean).join(' · ') || 'Not completed';
    return `<button type="button" class="challenge${selected ? ' selected' : ''}${solved ? ' solved' : ''}" data-challenge="${challenge.id}" aria-pressed="${selected}">
      <b>${challenge.name}</b><em>${state}</em><span>${challenge.hint}</span><i>${challenge.goal}</i></button>`;
  }).join('');
  return {
    label: 'Tactical challenges',
    body: `<div class="picker-head"><h1>Tactical challenges</h1><strong>${progress.count} of ${CHALLENGES.length} complete</strong></div>
      <p class="muted">Each has more than one way. The stones decide.</p>
      <div class="challenge-list">${rows}</div>`,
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
