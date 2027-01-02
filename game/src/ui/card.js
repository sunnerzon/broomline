/** The one card on the ice. While it is open the shot is locked; Enter takes the first action. */
export class Card {
  constructor(element) {
    this.element = element;
    element.addEventListener('cancel', (event) => event.preventDefault());
  }

  show({ label, body, actions, board = false }) {
    this.element.setAttribute('aria-label', label);
    this.element.innerHTML = `${body}<div class="actions"></div>`;
    this.element.classList.toggle('board', board); // the whole page rather than a card on the ice
    const row = this.element.lastElementChild;
    row.classList.toggle('thirds', !board && actions.filter((action) => !action.wide).length === 4);
    actions.forEach(({ name, detail, wide, place, run }, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = index === 0 ? 'primary' : place ?? (wide ? 'wide' : '');
      button.append(Object.assign(document.createElement('b'), { textContent: name }));
      if (detail) button.append(Object.assign(document.createElement('small'), { textContent: detail }));
      button.addEventListener('click', () => { this.element.close(); run(); });
      row.append(button);
    });
    if (!this.element.open) this.element.showModal();
    row.firstElementChild.focus({ focusVisible: false });
    this.element.scrollTop = 0;
  }

  /** The opening in a board through which the ice is seen, or null. */
  get preview() {
    return this.element.open ? this.element.querySelector('.preview')?.getBoundingClientRect() ?? null : null;
  }

  get isOpen() {
    return this.element.open;
  }
}
