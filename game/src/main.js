import { PLAYER, Session } from './play/session.js';
import { RinkAudio } from './audio/rink-audio.js';
import { RinkRenderer } from './view/rink-renderer.js';
import { Card } from './ui/card.js';
import { ShotDirector } from './view/shot-director.js';
import { IceCue } from './ui/ice-cue.js';
import { ResultBanner } from './ui/result-banner.js';
import { SameThrowBoard } from './ui/same-throw-board.js';
import { Scoreboard, endLabel } from './ui/scoreboard.js';
import { ShotControls } from './ui/shot-controls.js';
import { ShotInput } from './ui/shot-input.js';
import { centreCard, layoutStage, placeInterface } from './ui/stage-layout.js';
import { CALL_CUES, callChoiceCard, callResultCard } from './ui/call-card.js';
import { CALLED_SWEEP, ROUTES, placeAtGate } from './play/call-your-contact.js';
import { bindPicker, pickerCard } from './ui/challenge-picker.js';
import { ThreeThrows } from './play/three-throws.js';
import { goldOnTheLane } from './play/lane-trap.js';
import { CHALLENGES } from './play/challenges.js';
import { callForWeight } from './play/delivery.js';
import { CUES, challengeCard, choicesFor, comparisonCard, endCard, finalCard, openingCard, phaseName, playOnCard } from './ui/messages.js';
import { setText } from './ui/set-text.js';
import { RING_RADII } from './core/sheet.js';

const canvas = document.getElementById('rink');
const sheetMap = document.getElementById('sheet-map');
const banner = document.getElementById('challenge-banner');
const renderer = new RinkRenderer(canvas);
const audio = new RinkAudio();
const card = new Card(document.getElementById('card'));
const cue = new IceCue();
const director = new ShotDirector();
const resultBanner = new ResultBanner();
const sameThrow = new SameThrowBoard();
const scoreboard = new Scoreboard();

const storyBar = document.getElementById('story');

const MAP_UNTIL = -8; // metres: by then the stone is in the wide view of the house

let stage;
let counting = [];
let reportDelay = null;
let cueHold = 0;
let mapPinned = false;
let slowPractice = false;
let replay = null; // the three stones of a finished trap, played again

const session = new Session({
  matchBegan() { cueHold = 0; },
  turnBegan() { counting = []; },
  rivalCalled(plan) { announce(CUES.rivalCall(plan), Infinity); },
  stoneReleased(team) {
    if (session.comparison) announce(CUES.sameThrow(session.comparison.way), Infinity);
    else if (team === PLAYER) announce(CUES.slide(session.match.isFinalStone, shotName()), Infinity);
    audio.release();
    renderer.trail.fade(0.8);
  },
  stonesTouched(contact) {
    audio.hit(contact.force);
    renderer.addImpact(contact, session.match.world.stones);
  },
  stonesRested() { cueHold = 0; },
  guardRestored() { announce(CUES.guardRestored, 3.5); },
  iceDressed() {
    cueHold = 0;
    renderer.trail.clear();
  },
  endScored(result) {
    counting = result.counting;
    announce(CUES.counting, Infinity);
    audio.endBell();
    reportDelay = 1.8; // let the count be seen on the ice first
  },
}, seedFromPage());

/** A hard throw goes by its weight's name; anything softer on the last stone is a draw. */
function shotName() {
  const name = callForWeight(session.delivery.weight);
  return ['Hack weight', 'Take-out', 'Peel'].includes(name) ? name : 'Draw';
}

/** Shows a message for a while; afterwards the cue returns to whose turn it is. */
function announce(message, seconds) {
  cue.say(message);
  cueHold = seconds;
}

function seedFromPage() {
  const asked = Number(new URLSearchParams(location.search).get('seed'));
  return asked || Date.now();
}

function showReport() {
  const { match } = session;
  const { result } = match;
  const finished = match.phase === 'finished';
  if (session.call) return showCallResult();
  if (session.challenge && (finished || !session.challenge.playsOn)) return showChallengeResult();
  if (finished) audio[match.winner === PLAYER ? 'win' : 'lose']();
  else audio.score(result.points, result.team === PLAYER);
  if (session.problem) return openCard(playOnCard(match), playOnOptions());
  openCard(finished ? finalCard(match) : endCard(match), finished ? matchOptions() : endOptions(match));
}

function endOptions(match) {
  const next = { name: match.end >= match.ends ? 'Play the extra end' : 'Next end', run: () => session.continueToNextEnd() };
  const challenges = { name: 'Tactical challenges', wide: true, run: () => openPicker() };
  return session.isOpening ? [next, { name: 'Try the last stone again', wide: true, run: restartOpening }, challenges] : [next, challenges];
}

/** After the choice between a point and the hammer: play what it led to, or choose again. */
const playOnOptions = () => [
  { name: 'Play the final end', run: () => session.continueToNextEnd() },
  { name: 'Choose again', wide: true, run: () => setOutChallenge(session.challenge.id) },
];

function matchOptions() {
  return [
    { name: session.isOpening ? 'Try the last stone again' : 'Last stone challenge', run: restartOpening },
    { name: 'Quick match', detail: '4 ends • 4 stones', run: () => startMatch('quick') },
    { name: 'Club match', detail: '8 ends • 8 stones', run: () => startMatch('club') },
    { name: 'Challenges', detail: `${session.progress.count} of ${CHALLENGES.length} complete`, run: () => openPicker() },
  ];
}

/** The challenge list. The chosen challenge is laid out for real on the ice beside it. */
function openPicker(id = (session.progress.nextOpen() ?? CHALLENGES[0]).id) {
  setOutChallenge(id);
  const elsewhere = session.paused
    ? [{ name: 'Back to the match', wide: true, run: returnToMatch }]
    : [
      { name: 'Last stone', detail: 'One final decision', place: 'third', run: () => { restartOpening(); openCard(openingCard, openingOptions()); } },
      { name: 'Quick 4×4', detail: 'Four ends • four stones a side', place: 'third', run: () => startMatch('quick') },
      { name: 'Club 8×8', detail: 'Eight ends • eight stones a side', place: 'third', run: () => startMatch('club') },
    ];
  const calls = session.challenge.timing ? [{ name: 'Call your contact', detail: `${session.calls.count} of 2 mastered`, place: 'beside', run: openCalls }] : [];
  openCard(pickerCard(id, session.progress, session.match), [{ name: 'Play selected challenge', run: () => {} }, ...calls, ...elsewhere]);
  bindPicker(card.element, id, openPicker);
}

function setOutChallenge(id) {
  renderer.trail.clear();
  session.startChallenge(id);
}

/** Call Your Contact: choose the route, at full speed or for practice; free play is always there too. */
function openCalls() {
  setOutChallenge('double-for-the-win');
  const { calls } = session;
  const call = (route) => ({ name: `Call ${ROUTES[route].name}`, run: () => startCall(route) });
  const [first, second] = calls.isMastered('direct') && !calls.isMastered('wick') ? ['wick', 'direct'] : ['direct', 'wick'];
  const both = calls.bothRuns ? [{ name: 'See your two routes', wide: true, run: showRoutes }] : [];
  openCard(callChoiceCard(calls), [
    call(first), { ...call(second), wide: true }, ...both,
    { name: slowPractice ? 'Practice: slow' : 'Full speed', detail: slowPractice ? 'No mastery. Press for full speed' : 'Press for slow practice', run: () => { slowPractice = !slowPractice; openCalls(); } },
    { name: 'Play it yourself', detail: 'Same stones, free aim and sweep', run: () => setOutChallenge('double-for-the-win') },
  ]);
}

function startCall(route) {
  renderer.trail.clear();
  session.startCall(route, { slow: slowPractice });
}

function showCallResult() {
  const { callOutcome: outcome, calls } = session;
  audio[outcome.made ? 'win' : 'lose']();
  const other = outcome.route === 'direct' ? 'wick' : 'direct';
  const retry = { name: outcome.made ? 'Throw it again' : 'Try again', run: () => startCall(outcome.route) };
  const next = { name: `Call ${ROUTES[other].name}`, run: () => startCall(other) };
  const routes = { name: 'All calls', run: openCalls };
  const fullSpeed = { name: 'Now at full speed', run: () => { slowPractice = false; startCall(outcome.route); } };
  const actions = calls.bothRuns ? [{ name: 'See your two routes', run: showRoutes }, retry, routes]
    : outcome.mastered ? [next, retry, routes] : outcome.made ? [fullSpeed, retry, routes] : [retry, next, routes];
  openCard(callResultCard(outcome, calls), actions);
}

function showRoutes() {
  const runs = session.calls.bothRuns;
  renderer.sideBySide.show(Object.values(runs), { withLanes: true, closeUp: true });
  sameThrow.open(runs, () => {
    renderer.sideBySide.show(null);
    openCalls();
  });
}

function showChallengeResult() {
  const { match, challenge, challengeSolved, comparison, progress } = session;
  if (!comparison) audio[challengeSolved ? 'win' : 'lose']();
  const next = progress.nextOpen(challenge.id);
  const retry = { name: 'Try again', run: () => setOutChallenge(challenge.id) };
  const list = { name: 'All challenges', run: () => openPicker(next?.id) };
  const forward = next && { name: 'Next challenge', detail: next.name, run: () => setOutChallenge(next.id) };
  const actions = !challengeSolved ? [retry, { ...list, wide: true, run: () => openPicker(challenge.id) }]
    : forward ? [forward, retry, list] : [list, { ...retry, wide: true }];
  const otherTime = comparison?.kind === 'timing' ? (comparison.way === 'late' ? 'early' : 'late') : session.otherTime;
  const otherIce = comparison?.way === 'fresh' ? 'polished' : 'fresh';
  if (otherTime) actions.push({ name: `Same throw, swept ${otherTime}`, wide: true, run: () => again(() => session.sweepAgain(otherTime)) });
  else if (comparison || session.canCompare) actions.push({ name: `Same throw, ${otherIce} ice`, wide: true, run: () => again(() => session.throwAgain(otherIce)) });
  if (session.story) actions.push({ name: 'See your three stones again', wide: true, run: tellStory });
  if (session.bothRuns) actions.unshift({ name: 'See both side by side', run: showSideBySide });
  openCard(comparison ? comparisonCard(session.bothRuns) : challengeCard(match, challenge, challengeSolved, progress, CHALLENGES.length), actions);
}

/** Both runs of the compared throw at once; closing it brings the result card back. */
function showSideBySide() {
  const runs = session.bothRuns;
  renderer.sideBySide.show(Object.values(runs), { withLanes: session.comparison.kind === 'timing' });
  sameThrow.open(runs, () => {
    renderer.sideBySide.show(null);
    showChallengeResult();
  });
}

/** Plays the finished trap again from its record, with its three steps named on the ice. */
function tellStory() {
  renderer.trail.clear();
  replay = new ThreeThrows(session.story);
  storyBar.showModal();
}
storyBar.querySelector('button').addEventListener('click', () => storyBar.close());
storyBar.addEventListener('close', () => {
  replay = null;
  renderer.trail.clear();
  showChallengeResult();
});

/** The picture of the replay: its own stones and ice, and the facts of the end as it was really counted. */
function storyView() {
  const { match } = session;
  const { world, stone, paths, finishedRuns, index } = replay;
  const [contact] = paths.contacts;
  const { result } = match;
  const before = { ...match.score };
  if (result.team) before[result.team] -= result.points;
  const resting = world.stones.find(({ id }) => id === stone.id) ?? stone;
  return {
    mainView: stage.mainView, overview: null,
    ice: world.ice, earlierIce: replay.earlierIce, trackIce: null,
    stones: world.stones, deliveredId: stone.id, sweeping: replay.sweeping, sweepTeam: replay.team,
    showSweepers: world.isMoving && stone.inPlay && (!stone.touched || replay.sweeping || replay.isLingering),
    aim: null, projected: null, outlook: null, gate: null,
    earlierRuns: finishedRuns.filter(({ team }) => team === 'yellow'),
    struck: paths.struck, thrown: { points: paths.of(stone.id), team: replay.team }, contacts: paths.contacts,
    counting: replay.isOver ? result.counting : [],
    story: {
      ice: index === 0 && world.isMoving ? world.ice : replay.earlierIce,
      gold: index === 2 ? finishedRuns[1] : index === 1 && paths.contacts.length + !world.isMoving ? { points: paths.of(stone.id) } : null,
      answer: replay.isAnswered ? contact ?? resting : null,
      facts: { metres: goldOnTheLane(match), result, before, after: match.score },
    },
  };
}

function again(throwIt) {
  renderer.trail.clear();
  counting = [];
  throwIt();
}

function returnToMatch() {
  renderer.trail.clear();
  session.resumeMatch();
  counting = session.match.result.counting;
  announce(CUES.counting, Infinity);
  openCard(endCard(session.match), endOptions(session.match));
}

const isCovered = () => card.isOpen || sameThrow.isOpen || storyBar.open;

const openingOptions = () => [
  { name: 'Take the last stone', run: () => audio.unlock() },
  { name: 'Tactical challenges', wide: true, run: () => { audio.unlock(); openPicker(); } },
];

function openCard(content, actions) {
  card.show({ ...content, actions });
  centreCard(card.element, stage);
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
  if (!session.canAim || session.delivery.locked) return;
  session.delivery.flipTurn();
  audio.turnFlip();
};
const toggleSound = () => audio.setMuted(!audio.muted);
const toggleMap = () => { mapPinned = !mapPinned; };

const controls = new ShotControls({
  onTurn: flipTurn,
  onDeliver: () => session.deliver(),
  onSweep: setSweep,
  onSound: toggleSound,
  onMap: toggleMap,
});

const input = new ShotInput(canvas, renderer.camera, {
  gesture: () => audio.unlock(),
  isBlocked: isCovered,
  canAim: () => session.canAim && !card.isOpen,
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
  map: toggleMap,
});

function resize() {
  stage = layoutStage(innerWidth, innerHeight);
  renderer.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
  renderer.camera.setViewport(stage.mainView);
  renderer.camera.lookAtHouse();
  renderer.camera.settle();
  placeInterface(stage, renderer.camera.toScreen(-RING_RADII.twelve, 0).x);
  if (card.isOpen) centreCard(card.element, stage);
}

/** Leaves the running stone's path on the ice, and brush strokes where it was swept. */
function recordTrail(dt) {
  const { stones, delivered } = replay?.world ?? session.match.world;
  for (const stone of stones) if (stone.moving) renderer.trail.addGlide(stone.id, stone.x, stone.y);
  if (!(replay ? replay.sweeping : session.match.crew.working) || !delivered) return;
  const heading = Math.atan2(delivered.vy, delivered.vx);
  renderer.trail.addPass(delivered.x + Math.cos(heading) * 0.42, delivered.y + Math.sin(heading) * 0.42, heading, dt);
}

function moveCamera(dt) {
  const { stones, delivered } = session.match.world;
  director.direct(renderer.camera, { stones, delivered, sliding: session.isSliding, counted: counting.length > 0 || Boolean(session.match.result), cardOpen: card.isOpen, preview: card.preview, story: Boolean(replay) }, dt);
}

/** The map helps to aim and to follow a stone that is still far from the house. */
function mapShown() {
  if (card.isOpen || session.match.result) return false;
  const { delivered } = session.match.world;
  return mapPinned || session.canAim || (session.isSliding && delivered?.x < MAP_UNTIL);
}

function viewState() {
  const { match, delivery } = session;
  const aiming = session.canAim;
  return {
    mainView: stage.mainView,
    overview: mapShown() ? stage.overview : null,
    ice: match.world.ice,
    earlierIce: session.isSliding ? match.lastThrow.ice : null,
    trackIce: card.isOpen || match.result ? null : session.isSliding ? match.lastThrow.ice : match.world.ice,
    stones: match.world.stones,
    deliveredId: match.world.delivered?.id ?? null,
    sweeping: match.crew.working,
    sweepTeam: session.slidingTeam,
    // After a hit the crew steps out of the picture, unless the thrown stone is still being swept.
    showSweepers: session.isSliding && Boolean(match.world.delivered?.inPlay) && (!match.world.delivered.touched || match.crew.working),
    aim: aiming && !card.isOpen ? { path: delivery.aimGuide(match.world.ice), broom: { x: 0, y: delivery.broomY }, team: PLAYER, turn: delivery.turn } : null,
    projected: match.world.delivered?.touched ? null : session.projected, // a hit ends the forecast at once
    gate: session.call && !card.isOpen && !match.result && !session.paths.contacts.length ? { ...ROUTES[session.call.route].gate, state: gateState() } : null,
    outlook: session.outlook,
    struck: session.isSliding || match.result ? session.paths.struck : [], // gone again when the next stone is aimed
    thrown: match.result ? { points: session.paths.of(match.lastThrownId), team: session.slidingTeam } : null,
    contacts: match.result ? session.paths.contacts : [],
    counting,
    measureFrom: counting.length > 0 && !session.paths.contacts.length, // after a hit the paths tell the story
  };
}

/** The gate on the ice is advice only: where the stone is for it, or how the sweeping stands once begun. */
function gateState() {
  const { match, call, isSliding } = session;
  if (!isSliding || !match.world.delivered) return 'before';
  const { steps } = match.lastThrow.sweep;
  if (steps) return steps >= CALLED_SWEEP ? 'done' : 'inside';
  return placeAtGate(call.route, match.world.delivered.x);
}

function updateInterface(dt) {
  const { match, sweepState, canAim } = session;
  const cardOpen = card.isOpen;
  if (sweepState === 'spent') announce(CUES.spent, Infinity);
  if (cueHold > 0) cueHold -= dt;
  else cue.say(match.throwing === PLAYER ? CUES.aim(match, session.problem) : CUES.rivalThinking);
  if (session.call && !match.result) cue.say(CALL_CUES(session));
  const choosing = (session.isOpening || session.problem) && canAim && !cardOpen;
  if (choosing && session.call) cue.offer(`Called: ${ROUTES[session.call.route].name}${session.call.slow ? ' • slow practice' : ''}`, [{ name: ROUTES[session.call.route].contact, note: ROUTES[session.call.route].skill }]);
  else if (choosing) cue.offer(...choicesFor(match, session.problem));
  cue.update({
    showDecision: choosing,
    stones: match.world.stones,
    camera: renderer.camera,
  });
  const previewing = cardOpen && !card.preview && session.challenge && match.phase === 'ready';
  banner.hidden = !previewing;
  if (previewing) setText(banner, `${session.challenge.name} • ${session.challenge.goal}`);
  const phase = phaseName({ match, sweepState, isOpening: session.isOpening, challenge: session.problem, comparing: session.comparison?.way, cardOpen, playerThrows: match.throwing === PLAYER });
  const rivalStone = session.isSliding && session.slidingTeam !== PLAYER;
  scoreboard.update(match, phase, {
    full: mapPinned && !cardOpen && !match.result,
    title: session.challenge || session.isOpening ? '' : `${match.format} match`,
    call: rivalStone && session.plan ? CUES.rivalCall(session.plan)[0] : '',
  });
  sheetMap.hidden = !mapShown();
  resultBanner.update(match, {
    visible: Boolean(match.result) && !isCovered(),
    heading: session.comparison ? 'Same throw' : session.challenge && !session.challenge.playsOn ? 'Last stone' : endLabel(match),
    tellIce: Boolean(session.challenge && !session.challenge.playsOn),
    decisive: !session.comparison && match.end >= match.ends,
  });
  controls.update({
    aiming: canAim && !cardOpen,
    sliding: session.isSliding,
    rivalTurn: !match.result && !session.comparison && match.throwing !== PLAYER,
    delivery: session.delivery,
    energy: match.crew.energy,
    sweepState,
    muted: audio.muted,
  });
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!isCovered()) {
    input.update(dt);
    session.update(dt, input.hurrying);
    if (reportDelay !== null && (reportDelay -= dt) <= 0) {
      reportDelay = null;
      showReport();
    }
  }
  if (replay) {
    for (const contact of replay.update(dt)) {
      audio.hit(contact.force);
      renderer.addImpact(contact, replay.world.stones);
    }
  }
  if (session.isSliding || replay?.world.isMoving) recordTrail(dt);
  moveCamera(dt);
  const { match } = session;
  renderer.draw(replay ? storyView() : viewState(), dt);
  const fastest = (replay?.world ?? match.world).stones.reduce((top, s) => Math.max(top, s.moving ? Math.hypot(s.vx, s.vy) : 0), 0);
  audio.update({ stoneSpeed: fastest, sweeping: replay ? replay.sweeping : match.crew.working });
  updateInterface(dt);
  requestAnimationFrame(frame);
}

addEventListener('resize', resize);
resize();
// Read-only window on the running game for the play-tests in tests/.
globalThis.broomline = { session, renderer, get replay() { return replay; } };
openCard(openingCard, openingOptions());
requestAnimationFrame(frame);
