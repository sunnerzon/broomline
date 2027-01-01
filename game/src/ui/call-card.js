import { CALLED_SWEEP, CALLED_THROW, LEAST_CALLED_SWEEP, ROUTES, placeAtGate } from '../play/call-your-contact.js';
import { STEP } from '../core/stone-physics.js';
import { resultName } from './messages.js';

const seconds = (steps) => (steps * STEP).toFixed(1);

/** The route as a small drawing: the thrown stone, and the stones it meets, numbered. Not a result. */
const DRAWINGS = {
  direct: '<path d="M4 44H150" class="p"/><circle cx="118" cy="62" r="9" class="r" opacity=".45"/><circle cx="166" cy="42" r="11" class="y"/><text x="166" y="47">1</text>',
  wick: '<path d="M4 44L106 50L150 36" class="p"/><circle cx="116" cy="64" r="11" class="r"/><text x="116" y="69" fill="#fff">1</text><circle cx="166" cy="30" r="11" class="y"/><text x="166" y="35">2</text>',
};
const DRAWING_STYLE = '<style>.p{fill:none;stroke:#c8232f;stroke-width:4}.r{fill:#d42a36;stroke:#5b0d14;stroke-width:2}.y{fill:#f2b92c;stroke:#6b4c05;stroke-width:2}svg text{font:800 14px system-ui,sans-serif;text-anchor:middle}</style>';

export function callChoiceCard(calls) {
  const panel = ({ id, name, contact, skill, risk }) => {
    const { thrown, made } = calls.tries[id];
    const mastered = calls.isMastered(id);
    return `<div class="route${mastered ? ' mastered' : ''}" data-route="${id}"><h2>${name}<em>${mastered ? '✓' : 'Not yet'}${thrown ? ` ${made} of ${thrown}` : ''}</em></h2>
      <svg viewBox="0 0 220 88" aria-hidden="true">${DRAWING_STYLE}${DRAWINGS[id]}</svg>
      <strong>${contact}</strong><p>${skill}</p><p>${risk}</p></div>`;
  };
  return {
    label: 'Call your contact',
    body: `<div class="picker-head"><h1>Call your contact</h1><strong>${calls.count} of 2 mastered</strong></div>
      <p class="muted">Weight ${CALLED_THROW.weight * 100}, clockwise, already set. The sweeping is yours.</p>
      <div class="routes">${Object.values(ROUTES).map(panel).join('')}</div>`,
  };
}

/** What really happened to a called throw, and what was missing when the route was not made. */
export function callResultCard({ route, slow, contact, swept, counted, made, mastered, run }, calls) {
  const { name, contact: wanted } = ROUTES[route];
  const title = mastered ? `${name} mastered` : made ? `${name} practised` : contact && !swept ? 'Not your sweep yet' : contact ? 'Right contact, too few points' : 'Another contact';
  const tick = (ok, words) => `<div class="option"><b class="${ok ? 'cyan' : 'red'}">${ok ? '✓' : '×'}</b><span>${words}</span></div>`;
  const { from, to, steps } = run.sweep;
  return {
    label: title,
    body: `<p class="eyebrow">Called: ${name}${slow ? ' • slow practice' : ''} • ${calls.count} of 2 mastered</p>
      <h1 class="${made ? 'cyan' : ''}">${title}</h1>
      ${tick(contact, contact ? wanted : `Called “${wanted.toLowerCase()}”. It met ${metWords(run.met)}`)}
      ${tick(swept, steps ? `You swept ${seconds(steps)} s, ${(-from).toFixed(1)} to ${(-to).toFixed(1)} m from the tee, begun ${STARTED[placeAtGate(route, from)]}` : `You did not sweep. At least ${seconds(LEAST_CALLED_SWEEP)} s is needed`)}
      ${tick(counted, `${resultName(run.result)} • ${run.score.red}:${run.score.yellow}`)}`,
  };
}

const STARTED = { before: 'before the band', ready: 'before the band', inside: 'in the band', past: 'past the band' };

const MET = { 'yellow-shot': 'gold’s shot stone', 'red-corner': 'your red', 'yellow-guard': 'the guard', 'yellow-wing-guard': 'the wing guard', 'red-second': 'your back red', 'yellow-third': 'gold’s back stone' };
const metWords = (met) => (met.length ? met.slice(0, 2).map((id) => MET[id]).join(', then ') : 'nothing');

/** The bottom line while a called stone is aimed or runs: where to sweep, and how long it has been. */
export function CALL_CUES({ call, match, isSliding, paths }) {
  const { name, gate } = ROUTES[call.route];
  if (!isSliding) return [`${name} • throw is set`, 'Enter to throw. Then hold SPACE from the band on the ice.'];
  const { delivered } = match.world;
  const { steps } = match.lastThrow.sweep;
  if (paths.contacts.length || !delivered) return [`${name} • swept ${seconds(steps)} s`, 'The stones decide.'];
  if (match.crew.working) return steps >= CALLED_SWEEP ? ['Brooms up', `${seconds(steps)} s is enough.`] : [`Hold • ${seconds(steps)} s`, `About ${seconds(CALLED_SWEEP)} s on the stone’s clock.`];
  if (steps) return [`Brooms up • ${seconds(steps)} s`, steps >= LEAST_CALLED_SWEEP ? 'Now watch the contact.' : `At least ${seconds(LEAST_CALLED_SWEEP)} s is needed.`];
  return {
    before: [`Wait • ${(gate.from - delivered.x).toFixed(0)} m`, 'Brooms down at the band.'],
    ready: ['Get ready', 'The band is next.'],
    inside: ['Sweep now', 'Hold SPACE.'],
    past: ['Past suggested band', 'Try anyway: hold SPACE.'],
  }[placeAtGate(call.route, delivered.x)];
}
