import { callForWeight } from '../play/delivery.js';
import { setText } from './set-text.js';

const byId = (id) => document.getElementById(id);
const LOW_ENERGY = 0.25;

const SWEEP_HINTS = {
  idle: 'Locked',
  waiting: 'After release',
  ready: 'Hold space',
  sweeping: 'Held',
  spent: 'No energy',
  'rival-stone': 'Opponent turn',
  'rival-sweeping': 'Opponent turn',
};
const ENERGY_NAMES = {
  sweeping: 'Sweeping',
  spent: 'Spent · brooms up',
  'rival-stone': 'Gold brooms up',
  'rival-sweeping': 'Gold sweeping',
};

/** The footer: turn, weight, deliver, sweep, energy and sound, each showing whether it can be used. */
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

  update({ aiming, sliding, delivery, energy, sweepState, muted }) {
    this.showDelivery(aiming, sliding, delivery);
    this.showSweeping(sweepState, energy);
    setText(byId('sound-name'), muted ? 'Sound off' : 'Sound on');
  }

  showDelivery(aiming, sliding, delivery) {
    this.turn.disabled = this.deliver.disabled = !aiming;
    byId('weight-block').classList.toggle('live', aiming);
    const clockwise = delivery.turn > 0;
    setText(byId('turn-name'), clockwise ? 'CW' : 'CCW');
    byId('turn-icon').classList.toggle('mirrored', !clockwise);
    setText(byId('turn-hint'), `Curls ${clockwise ? 'down' : 'up'} · Q / E`);
    setText(byId('weight-name'), callForWeight(delivery.weight));
    setText(byId('weight-value'), String(Math.round(delivery.weight * 100)));
    fill('weight-bar', delivery.weight);
    setText(byId('deliver-hint'), aiming ? 'Enter' : sliding ? 'Released' : 'Locked');
  }

  showSweeping(state, energy) {
    const low = state === 'sweeping' && energy < LOW_ENERGY;
    this.sweep.disabled = !['waiting', 'ready', 'sweeping'].includes(state);
    this.sweep.className = state === 'sweeping' ? (low ? 'held low' : 'held') : state === 'ready' ? 'ready' : '';
    setText(byId('sweep-hint'), SWEEP_HINTS[state]);
    byId('energy-block').className = `gauge ${state.startsWith('rival') ? 'rival' : low ? 'low' : state === 'sweeping' ? 'sweeping' : ''}`;
    setText(byId('energy-name'), low ? 'Low energy' : ENERGY_NAMES[state] ?? 'Brooms up');
    // Round up, so 0% is shown only when the crew really is spent.
    setText(byId('energy-value'), `${Math.ceil(energy * 100)}%`);
    fill('energy-bar', energy);
  }
}

function fill(id, share) {
  byId(id).firstElementChild.style.transform = `scaleX(${share.toFixed(3)})`;
}
