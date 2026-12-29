/** Writes text only when it changed, so a live readout costs nothing while it stands still. */
export function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}
