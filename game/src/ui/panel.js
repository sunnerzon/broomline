/** One message panel with actions; Enter takes the first action. */
export class Panel {
  constructor(element) {
    this.element = element;
    element.addEventListener('cancel', (event) => event.preventDefault());
  }

  show({ title, body, actions }) {
    this.element.innerHTML = `<h1>${title}</h1>${body}<div></div>`;
    const row = this.element.lastElementChild;
    actions.forEach(({ label, run }) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => { this.hide(); run(); });
      row.append(button);
    });
    if (!this.element.open) this.element.showModal();
    row.firstElementChild?.focus();
  }

  hide() {
    if (this.element.open) this.element.close();
  }

  get isOpen() {
    return this.element.open;
  }
}
