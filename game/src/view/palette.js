/** Colours shared by everything painted on the rink. */
export const RINK = {
  ice: '#cad9e8',
  navy: '#1c2f45',
  ringBlue: '#1b4fa2',
  ringWhite: '#e9f0f6',
  ringRed: '#b92836',
  button: '#f8fafc',
  hogRed: '#c03442',
  aim: '#c4122c', // guides and forecasts
  sweepGlow: '#e4fbff',
  board: '#161f29',
  boardEdge: '#4a5968',
  stripPanel: '#1b2530',
};

export const TEAM_COLOURS = {
  red: { main: '#d52a36', light: '#ff7a78', dark: '#7d0f1b', mark: '#ffffff' },
  yellow: { main: '#f2bc32', light: '#ffe99a', dark: '#8a5a06', mark: '#1b2530' },
};

/** An offscreen canvas with whole-pixel dimensions. */
export function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return canvas;
}
