import { setText } from './set-text.js';

const STONE_MARGIN = 26; // px around a stone

/** What to do now, in the bottom bar, and the panel of two choices on the ice before a stone. */
export class IceCue {
  constructor() {
    this.title = document.getElementById('cue-title');
    this.text = document.getElementById('cue-text');
    this.decision = document.getElementById('decision');
  }

  say([title, text]) {
    setText(this.title, title);
    setText(this.text, text);
  }

  /** Fills the panel of two choices: a name and what it risks. */
  offer(title, choices) {
    const html = `<strong>${title}</strong>${choices.map(({ name, note }) => `<p><b>${name}</b><span>${note}</span></p>`).join('')}`;
    if (html === this.offered) return;
    this.decision.innerHTML = html;
    this.decision.classList.remove('upper');
    this.offered = html;
  }

  /** The panel keeps to the lower corner, and moves up when a stone lies there. */
  update({ showDecision, stones, camera }) {
    this.decision.hidden = !showDecision;
    if (!showDecision || this.decision.classList.contains('upper')) return;
    const box = this.decision.getBoundingClientRect();
    const covered = stones.some((stone) => {
      const { x, y } = camera.toScreen(stone.x, stone.y);
      return stone.inPlay && x > box.left - STONE_MARGIN && x < box.right + STONE_MARGIN && y > box.top - STONE_MARGIN && y < box.bottom + STONE_MARGIN;
    });
    if (covered) this.decision.classList.add('upper');
  }
}
