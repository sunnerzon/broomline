/** Colours shared by everything painted on the rink. */
export const RINK = {
  ice: '#c6deeb',
  navy: '#12304a',
  ringBlue: '#1a68a2',
  ringWhite: '#eaf4f7',
  ringRed: '#c44239',
  button: '#f9ffff',
  hogRed: '#cf5548',
  aim: '#a3142b', // guides and forecasts: warm and dark, never to be taken for a blue lane
  sweepCyan: '#79e9f8',
  board: '#0b1d2e',
  boardEdge: '#264a63',
  boardText: '#58758a',
  stripPanel: '#10263b',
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
