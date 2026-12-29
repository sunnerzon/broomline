/** Splits the window into the main ice, the whole-sheet strip and the bars around them. */
export function layoutStage(width, height) {
  const top = 84;
  const bottom = 76;
  const free = height - top - bottom;
  const overviewHeight = Math.round(Math.min(free * 0.2, ((width - 40) * 5) / 44));
  const gap = 10;
  return {
    mainView: { x: 0, y: top, width, height: free - overviewHeight - gap * 2 },
    overview: { x: 20, y: height - bottom - overviewHeight - gap, width: width - 40, height: overviewHeight },
  };
}
