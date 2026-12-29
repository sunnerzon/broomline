const HEADER = 84;
const FOOTER = 76;
const GAP = 10;
const WIDEST_CARD = 558;

/** Splits the window into the main ice, the whole-sheet strip and the bars around them. */
export function layoutStage(width, height) {
  const free = height - HEADER - FOOTER;
  const overviewHeight = Math.round(Math.min(free * 0.2, ((width - 40) * 5) / 44));
  return {
    mainView: { x: 0, y: HEADER, width, height: free - overviewHeight - GAP * 2 },
    overview: { x: 20, y: height - FOOTER - overviewHeight - GAP, width: width - 40, height: overviewHeight },
  };
}

/** Hands the canvas layout to the page, so cues, strip frame and card line up with the ice. */
export function placeInterface({ mainView, overview }, houseLeft) {
  const root = document.documentElement.style;
  root.setProperty('--ice-top', `${mainView.y}px`);
  root.setProperty('--ice-bottom', `${mainView.y + mainView.height - 8}px`);
  root.setProperty('--card-width', `${Math.max(330, Math.min(WIDEST_CARD, houseLeft - 50))}px`);
  root.setProperty('--card-height', `${mainView.height - 12}px`);
  const strip = document.getElementById('sheet-strip').style;
  for (const [side, value] of [['left', overview.x], ['top', overview.y], ['width', overview.width], ['height', overview.height]]) {
    strip[side] = `${value}px`;
  }
}

/** Centres the card on the ice; its height depends on what it says. */
export function centreCard(card, { mainView }) {
  card.style.top = `${mainView.y + Math.max(6, (mainView.height - card.offsetHeight) / 2)}px`;
}
