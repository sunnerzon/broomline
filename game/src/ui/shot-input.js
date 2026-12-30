const PULL_FOR_FULL_WEIGHT = 460; // pixels of drag
const LINE_PER_PIXEL = 0.002;     // metres of broom per pixel while pulling

/**
 * Mouse: move to place the broom, press and pull back (left) for weight, release to throw.
 * Keyboard: up/down broom, left/right weight, Q/E or T turn, Enter throws, Space sweeps.
 */
export class ShotInput {
  constructor(canvas, camera, handlers) {
    this.canvas = canvas;
    this.camera = camera;
    this.handlers = handlers;
    this.pull = null;
    this.held = new Set();
    canvas.addEventListener('pointerdown', (e) => this.beginPull(e));
    canvas.addEventListener('pointermove', (e) => this.movePointer(e));
    canvas.addEventListener('pointerup', (e) => this.endPull(e));
    canvas.addEventListener('pointercancel', () => this.cancelPull());
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); handlers.turn(); });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); handlers.nudgeWeight(e.deltaY < 0 ? 0.005 : -0.005); }, { passive: false });
    addEventListener('keydown', (e) => this.keyDown(e));
    addEventListener('keyup', (e) => this.keyUp(e));
    addEventListener('blur', () => this.releaseAll());
  }

  beginPull(event) {
    this.handlers.gesture();
    if (event.button !== 0 || !this.handlers.canAim()) return;
    this.canvas.setPointerCapture(event.pointerId);
    this.pull = { x: event.clientX, y: event.clientY, broomY: this.handlers.broomY() };
    this.handlers.setPulling(true);
  }

  movePointer(event) {
    if (!this.handlers.canAim()) return;
    if (!this.pull) {
      this.handlers.aimAt(this.camera.toSheet(event.clientX, event.clientY).y);
      return;
    }
    this.handlers.setWeight((this.pull.x - event.clientX) / PULL_FOR_FULL_WEIGHT);
    this.handlers.aimAt(this.pull.broomY + (event.clientY - this.pull.y) * LINE_PER_PIXEL);
  }

  endPull(event) {
    if (!this.pull) return;
    const pulled = this.pull.x - event.clientX;
    this.pull = null;
    this.handlers.setPulling(false);
    if (pulled > 24) this.handlers.deliver(); // a shorter pull is a change of mind
  }

  cancelPull() {
    this.pull = null;
    this.handlers.setPulling(false);
  }

  keyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { code } = event;
    if (code === 'KeyM' && !event.repeat) this.handlers.sound(); // sound is not part of the shot
    if (code === 'KeyN' && !event.repeat) this.handlers.map();
    if (this.handlers.isBlocked()) return;
    if (code === 'Space' || code.startsWith('Arrow')) event.preventDefault();
    this.handlers.gesture();
    this.held.add(code);
    if (event.repeat) return;
    if (code === 'Space') this.handlers.sweep(true);
    else if (code === 'KeyQ') this.handlers.setTurn(-1);
    else if (code === 'KeyE') this.handlers.setTurn(1);
    else if (code === 'KeyT') this.handlers.turn();
    else if (code === 'Enter') this.handlers.deliver();
    else if (code === 'Escape') this.cancelPull();
  }

  keyUp(event) {
    this.held.delete(event.code);
    if (event.code === 'Space') this.handlers.sweep(false);
  }

  releaseAll() {
    this.held.clear();
    this.cancelPull();
    this.handlers.sweep(false);
  }

  /** Held keys move the aim smoothly; Shift makes them fine. */
  update(dt) {
    if (!this.held.size || !this.handlers.canAim() || this.handlers.isBlocked()) return;
    const fine = this.held.has('ShiftLeft') || this.held.has('ShiftRight') ? 0.2 : 1;
    const axis = (plus, minus) => (this.held.has(plus) ? 1 : 0) - (this.held.has(minus) ? 1 : 0);
    const broom = axis('ArrowDown', 'ArrowUp');
    const weight = axis('ArrowRight', 'ArrowLeft');
    if (broom) this.handlers.aimAt(this.handlers.broomY() + broom * dt * 0.8 * fine);
    if (weight) this.handlers.nudgeWeight(weight * dt * 0.2 * fine);
  }

  /** Whether the fast-forward key is down. */
  get hurrying() {
    return this.held.has('KeyF');
  }
}
