/** Colours shared by everything painted on the rink. */
export const RINK = {
  ice: '#d5e7f1',
  navy: '#12304a',
  teal: '#0b6072',
  plum: '#5d2f68',
  coral: '#d9553f',
  board: '#0d1a27',
  boardEdge: '#24455c',
  boardText: '#9fc4d6',
};

export const TEAM_COLOURS = {
  red: { main: '#d81f30', light: '#ff6a64', dark: '#7f0f1f', mark: '#ffffff' },
  yellow: { main: '#ffc81a', light: '#fff0a0', dark: '#a86a00', mark: '#1c2430' },
};

/** An offscreen canvas with whole-pixel dimensions. */
export function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return canvas;
}
