import { callForWeight } from '../play/delivery.js';

const byId = (id) => document.getElementById(id);

/** The readouts and buttons for weight, turn and sweeping. */
export class ShotControls {
  constructor({ onTurn, onDeliver, onSweep, onSound }) {
    this.turn = byId('turn-button');
    this.deliver = byId('deliver-button');
    this.sweep = byId('sweep-button');
    this.sound = byId('sound-button');
    this.turn.addEventListener('click', onTurn);
    this.deliver.addEventListener('click', onDeliver);
    this.sound.addEventListener('click', onSound);
    this.sweep.addEventListener('pointerdown', (event) => {
      this.sweep.setPointerCapture(event.pointerId);
      onSweep(true);
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      this.sweep.addEventListener(end, () => onSweep(false));
    }
    // Enter and Space belong to the shot, never to whichever button was clicked last.
    for (const button of [this.turn, this.deliver, this.sweep, this.sound]) button.tabIndex = -1;
  }

  update({ aiming, sliding, delivery, crew, rivalSweeping, muted }) {
    this.turn.disabled = this.deliver.disabled = !aiming;
    this.sweep.disabled = !sliding;
    setText(this.turn, delivery.turn > 0 ? 'Turn: clockwise, curls down' : 'Turn: counter-clockwise, curls up');
    setText(byId('weight-name'), `Weight: ${callForWeight(delivery.weight)} (${Math.round(delivery.weight * 100)})`);
    byId('weight-bar').value = delivery.weight;
    byId('sweep-energy').value = crew.energy;
    const state = rivalSweeping ? 'Yellow sweeping' : crew.working ? 'Sweeping' : crew.energy === 0 ? 'Spent' : 'Brooms up';
    setText(byId('sweep-state'), `${state}, ${Math.round(crew.energy * 100)}% energy`);
    setText(this.sound, muted ? 'Sound off' : 'Sound on');
  }
}

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}
