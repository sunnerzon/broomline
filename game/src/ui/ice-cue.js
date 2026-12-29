import { setText } from './set-text.js';

const STONE_MARGIN = 24;     // px around a resting stone
const SWEEPERS_REACH = 112;  // px a running stone needs with a sweeper on either side

/**
 * The short message on the ice. It keeps to the lower corner and moves up when
 * a stone or its sweepers come its way.
 */
export class IceCue {
  constructor() {
    this.element = document.getElementById('cue');
    this.title = document.getElementById('cue-title');
    this.text = document.getElementById('cue-text');
    this.decision = document.getElementById('decision');
  }

  say([title, text]) {
    if (this.title.textContent !== title) this.moved = false;
    setText(this.title, title);
    setText(this.text, text);
  }

  update({ hidden, showDecision, stones, camera }) {
    this.element.hidden = hidden;
    this.decision.hidden = !showDecision;
    // The opening's two choices have the lower corner while they show.
    this.element.classList.toggle('lower', showDecision ? this.moved : !this.moved);
    if (hidden || this.moved) return;
    const box = this.element.getBoundingClientRect();
    const covered = stones.some((stone) => {
      const margin = stone.moving ? SWEEPERS_REACH : STONE_MARGIN;
      const { x, y } = camera.toScreen(stone.x, stone.y);
      return stone.inPlay && x > box.left - margin && x < box.right + margin && y > box.top - margin && y < box.bottom + margin;
    });
    if (covered) this.moved = true;
  }
}
