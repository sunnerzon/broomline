/** The one card on the ice. While it is open the shot is locked; Enter takes the first action. */
export class Card {
  constructor(element) {
    this.element = element;
    element.addEventListener('cancel', (event) => event.preventDefault());
  }

  show({ label, body, actions }) {
    this.element.setAttribute('aria-label', label);
    this.element.innerHTML = `${body}<div class="actions"></div>`;
    const row = this.element.lastElementChild;
    row.classList.toggle('thirds', actions.length === 4 && actions.every((action) => !action.wide));
    actions.forEach(({ name, detail, wide, run }, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = index === 0 ? 'primary' : wide ? 'wide' : '';
      button.append(Object.assign(document.createElement('b'), { textContent: name }));
      if (detail) button.append(Object.assign(document.createElement('small'), { textContent: detail }));
      button.addEventListener('click', () => { this.element.close(); run(); });
      row.append(button);
    });
    if (!this.element.open) this.element.showModal();
    row.firstElementChild.focus({ focusVisible: false });
    this.element.scrollTop = 0;
  }

  get isOpen() {
    return this.element.open;
  }
}
