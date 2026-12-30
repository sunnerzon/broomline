const HEADER = 60;
const FOOTER = 54;
const WIDEST_CARD = 558;
const MAP = { width: 220, height: 34, left: 18, top: 14 };

/** The ice takes everything between two slim bars; the map of the sheet sits in its corner. */
export function layoutStage(width, height) {
  return {
    mainView: { x: 0, y: HEADER, width, height: height - HEADER - FOOTER },
    overview: { x: MAP.left, y: HEADER + MAP.top, width: MAP.width, height: MAP.height },
  };
}

/** Hands the canvas layout to the page, so panels, map frame and card line up with the ice. */
export function placeInterface({ mainView, overview }, houseLeft) {
  const root = document.documentElement.style;
  root.setProperty('--ice-top', `${mainView.y}px`);
  root.setProperty('--ice-bottom', `${mainView.y + mainView.height}px`);
  root.setProperty('--card-width', `${Math.max(330, Math.min(WIDEST_CARD, houseLeft - 50))}px`);
  root.setProperty('--card-height', `${mainView.height - 12}px`);
  const map = document.getElementById('sheet-map').style;
  for (const [side, value] of [['left', overview.x], ['top', overview.y], ['width', overview.width], ['height', overview.height]]) {
    map[side] = `${value}px`;
  }
}

/** Centres the card on the ice; its height depends on what it says. */
export function centreCard(card, { mainView }) {
  card.style.top = `${mainView.y + Math.max(6, (mainView.height - card.offsetHeight) / 2)}px`;
}
