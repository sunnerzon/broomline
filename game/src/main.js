import { PLAYER, Session } from './play/session.js';
import { RinkAudio } from './audio/rink-audio.js';
import { RinkRenderer } from './view/rink-renderer.js';
import { Panel } from './ui/panel.js';
import { Scoreboard } from './ui/scoreboard.js';
import { ShotControls } from './ui/shot-controls.js';
import { ShotInput } from './ui/shot-input.js';
import { layoutStage } from './ui/stage-layout.js';
import { describeRivalCall, endReport, finalReport, openingBrief } from './ui/messages.js';

const canvas = document.getElementById('rink');
const callLine = document.getElementById('call-line');
const renderer = new RinkRenderer(canvas);
const audio = new RinkAudio();
const panel = new Panel(document.getElementById('panel'));
const scoreboard = new Scoreboard(document.getElementById('scoreboard'));

let stage;
let counting = [];
let reportDelay = null;

const session = new Session({
  turnBegan(team) {
    counting = [];
    callLine.textContent = team === PLAYER ? 'Your stone' : 'Yellow is thinking';
  },
  rivalCalled(plan) { callLine.textContent = describeRivalCall(plan); },
  stoneReleased(team) {
    audio.release();
    renderer.trail.fade(0.8);
    if (team === PLAYER) callLine.textContent = 'Hold Space to sweep';
  },
  stonesTouched(contact) {
    audio.hit(contact.force);
    renderer.addImpact(contact);
  },
  guardRestored() { callLine.textContent = 'Free guard zone: the guard goes back'; },
  iceDressed() { renderer.trail.clear(); },
  endScored(result) {
    counting = result.counting;
    callLine.textContent = '';
    audio.endBell();
    reportDelay = 1.8; // let the count be seen on the ice first
  },
}, seedFromPage());

function seedFromPage() {
  const asked = Number(new URLSearchParams(location.search).get('seed'));
  return asked || Date.now();
}

function showReport() {
  const { match } = session;
  const { result } = match;
  const finished = match.phase === 'finished';
  if (finished) audio[match.winner === PLAYER ? 'win' : 'lose']();
  else audio.score(result.points, result.team === PLAYER);
  const report = finished ? finalReport(match) : endReport(match, result);
  const actions = finished ? [] : [{ label: match.end >= match.ends ? 'Play the extra end' : 'Next end', run: () => session.continueToNextEnd() }];
  if (session.isOpening) actions.push({ label: 'Try the last stone again', run: restartOpening });
  if (session.isOpening || finished) {
    actions.push({ label: 'Match: 4 ends, 4 stones', run: () => startMatch('quick') });
    actions.push({ label: 'Match: 8 ends, 8 stones', run: () => startMatch('club') });
  }
  if (finished && !session.isOpening) actions.push({ label: 'Last stone challenge', run: restartOpening });
  panel.show({ ...report, actions });
}

function restartOpening() {
  renderer.trail.clear();
  session.startLastStone();
}

function startMatch(format) {
  renderer.trail.clear();
  session.startMatch(format);
}

const setSweep = (on) => {
  if (on && !session.sweepRequested && session.isSliding && session.slidingTeam === PLAYER) audio.call('sweep');
  session.sweepRequested = on;
};
const flipTurn = () => {
  if (!session.canAim) return;
  session.delivery.flipTurn();
  audio.turnFlip();
};
const toggleSound = () => audio.setMuted(!audio.muted);

const controls = new ShotControls({
  onTurn: flipTurn,
  onDeliver: () => session.deliver(),
  onSweep: setSweep,
  onSound: toggleSound,
});

const input = new ShotInput(canvas, renderer.camera, {
  gesture: () => audio.unlock(),
  isBlocked: () => panel.isOpen,
  canAim: () => session.canAim && !panel.isOpen,
  broomY: () => session.delivery.broomY,
  aimAt: (y) => session.delivery.aimAt(y),
  setPulling: (on) => { session.delivery.pulling = on; },
  setWeight: (weight) => session.delivery.setWeight(weight),
  nudgeWeight: (change) => { if (session.canAim) session.delivery.setWeight(session.delivery.weight + change); },
  turn: flipTurn,
  setTurn: (turn) => { if (session.delivery.turn !== turn) flipTurn(); },
  deliver: () => session.deliver(),
  sweep: setSweep,
  sound: toggleSound,
});

function resize() {
  stage = layoutStage(innerWidth, innerHeight);
  renderer.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
  renderer.camera.setViewport(stage.mainView);
  renderer.camera.lookAtHouse(true);
}

/** Leaves the running stone's path on the ice, and brush strokes where it was swept. */
function recordTrail(dt) {
  const { stones, delivered } = session.match.world;
  for (const stone of stones) if (stone.moving) renderer.trail.addGlide(stone.id, stone.x, stone.y);
  if (!session.match.crew.working || !delivered) return;
  const heading = Math.atan2(delivered.vy, delivered.vx);
  renderer.trail.addPass(delivered.x + Math.cos(heading) * 0.42, delivered.y + Math.sin(heading) * 0.42, heading, dt);
}

function moveCamera() {
  const { delivered } = session.match.world;
  if (session.isSliding && delivered?.inPlay) renderer.camera.follow(delivered);
  else renderer.camera.lookAtHouse();
}

function viewState() {
  const { match, delivery } = session;
  const aiming = session.canAim;
  return {
    ...stage,
    stones: match.world.stones,
    deliveredId: match.world.delivered?.id ?? null,
    sweeping: match.crew.working,
    sweepTeam: session.slidingTeam,
    showSweepers: session.isSliding && Boolean(match.world.delivered?.inPlay),
    aim: aiming ? { path: delivery.aimGuide(match.world.ice), broom: { x: 0, y: delivery.broomY }, team: PLAYER, turn: delivery.turn } : null,
    projected: session.projected,
    counting,
    measureFrom: counting.length > 0,
  };
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!panel.isOpen) {
    input.update(dt);
    session.update(dt, input.hurrying);
    if (reportDelay !== null && (reportDelay -= dt) <= 0) {
      reportDelay = null;
      showReport();
    }
  }
  if (session.isSliding) recordTrail(dt);
  moveCamera();
  const { match } = session;
  renderer.draw(viewState(), dt);
  const fastest = match.world.stones.reduce((top, s) => Math.max(top, s.moving ? Math.hypot(s.vx, s.vy) : 0), 0);
  audio.update({ stoneSpeed: fastest, sweeping: match.crew.working });
  scoreboard.update(match);
  controls.update({
    aiming: session.canAim,
    sliding: session.isSliding && session.slidingTeam === PLAYER,
    delivery: session.delivery,
    crew: match.crew,
    rivalSweeping: match.crew.working && session.slidingTeam !== PLAYER,
    muted: audio.muted,
  });
  requestAnimationFrame(frame);
}

addEventListener('resize', resize);
resize();
// Read-only window on the running game for the play-tests in tests/.
globalThis.broomline = { session, renderer };
panel.show({ ...openingBrief, actions: [{ label: 'Take the last stone', run: () => audio.unlock() }] });
requestAnimationFrame(frame);
