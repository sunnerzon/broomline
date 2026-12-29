# BROOMLINE

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/{owner}/{repo}/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/{owner}/{repo}/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**BROOMLINE — Every sweep changes the shot.** An original curling game for the desktop browser, seen from above. It opens on the last stone of a match you are losing 1–2, and then plays full matches against a rival skip. No build, no library, no network request.

## How it plays

**The last stone.** You are Red, in the final end, with the hammer and one stone. A guard blocks the straight line to Yellow's shot stone.

- Draw round the guard and lie closer than Yellow: 1 point, the match is tied and goes to an extra end.
- Take out Yellow's shot stone and keep two reds counting: 2 points and the match.
- Miss: Yellow wins.

The layout is fixed and no result is scripted. Every outcome comes from the stones at rest.

**The match.** 4 ends of 4 stones a side, or 8 ends of 8. The rival rehearses draws, guards and take-outs on the same physics, with its own hand error, and picks by the score, the hammer and the stones left. Ends count by the sport's rules: only the closest side scores, the scoring side gives up the hammer, a blank end keeps it, and a tie goes to an extra end. A free guard zone protects early guards (the first 3 stones of a short end, the first 5 of a long one).

**Sweeping.** Sweeping lowers friction and curl, so the stone runs further and straighter. The crew has energy for a little under half a draw. Swept ice stays slightly polished until the end is over, so an earlier path changes later shots. The ring ahead of a running stone shows where it would stop if nobody swept from now on.

## Controls

| Action | Mouse | Keyboard |
|---|---|---|
| Place the broom | move | ↑ ↓ (Shift for fine steps) |
| Weight | press and pull left, wheel for fine steps | ← → |
| Turn | right-click or the turn button | Q, E, or T to flip |
| Throw | let go | Enter |
| Sweep | hold SWEEP | hold Space |
| Faster slide | | hold F |
| Sound | the sound button | M |

A pull of less than 24 pixels is taken as a change of mind and does not throw.

## Run it

```sh
node --version   # 22.18 or later, for the hand-in program and tests only
python3 -m http.server 8080 --directory game
# open http://localhost:8080 in desktop Chrome; any static file server works
```

## Checks

```sh
sh tests/run-all.sh                             # rules, sweeping, opening problem, whole matches
node tests/play-in-browser.mjs takeout          # real mouse and keyboard; needs Playwright
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`play-in-browser.mjs` also takes `draw`, `miss`, `sweep-late` and `match`. `tools/map-last-stone.mjs` maps every delivery of the opening problem to its result.

## Known issues

- The interface (scoreboard, controls, panels) is a functional placeholder waiting for its design. The screenshots show it as it is and will be retaken.
- Played in headless Chromium at 1280×800 only. Other browsers, other window sizes, touch screens and a real graphics card: not verified.
- The sound is synthesised and its levels were measured, but nobody has judged it by ear: not verified.
- Weight is pulled to the left, so a press very close to the left edge leaves no room for a hard throw.

---

<sub>Entered on [make.fun](https://make.fun/?ref={referral_code}&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
