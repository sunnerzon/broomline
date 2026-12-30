# BROOMLINE — final game interface and art direction

> The game now follows `curling-r2-1230/` for layout, colours and camera. Where it differs from the plates described below, the newer plates win; the rules of play below still hold.

**Every sweep changes the shot.** Last stone: Red trails 1–2 and holds the hammer. A controlled draw around the guard can score one to tie and play an extra end; a harder take-out can keep two red stones closest to the centre and win 3–2. A miss can lose. Outcomes come from the simulated stone positions after they settle.

The `final/` images define the current visual layout and interaction states. They are **design references**, not actual rendered game screens or evidence of implemented mechanics. The game must render its camera, rocks, brush behavior, projections, score, input states and result from live game data. Display only the relevant state; comparison plates show alternatives side by side solely to describe styles.

## Current reference plates (1280 × 800)

| Image | State and intended behavior |
|---|---|
| `final/01-aim.jpg` | Aim and release. Broadcast close-up of the right house, game-owned aim guide terminating short of the target, broom target, fixed line score, hammer/stones left, exact weight and name, CW/CCW direction, DELIVER enabled, SWEEP locked, energy/sound. A compact tactical cue does not obscure the house. |
| `final/02-sweep-cover.jpg` | Main action look. Camera follows the moving stone; two uniformed sweepers, contacting brushes; historical brush hatches on the ice, separately rendered forecast target/dash; whole-sheet strip shows real stone locations and viewport. Red 1:2, correct end/hammer/status, locked turn/deliver, visibly depressed SWEEP and 42% energy. |
| `final/03-sweep-states.jpg` | Three distinct input/actor states: held at low energy (warning bar, still works), spent at zero (no new brushing, brooms lifted), opponent sweeping (gold jerseys, player input locked). Actual activations use the state machine, not fixed timings or styled animation alone. |
| `final/04-opening.jpg` | First-run last-stone card on left ice, preserves right house/guards and minimap. Red 1:2, hammer, draw +1 / extra end, take-out +2 / win, miss/loss. Exact aim, pull-left release, Q/E turn, arrow fine-adjust, Enter and Space controls. Gameplay input blocked during dialog. |
| `final/05-end-extra.jpg` | A scored tying end as a full-layout example. Show settled counting rock; update line score before card; 2:2, Gold takes hammer. Continue into extra end. |
| `final/06-end-variants.jpg` | Same end-report card in scored/blank/at-limit tie variants. Scored: other side takes hammer. Blank: current hammer retained. Tied at planned limit: specific PLAY THE EXTRA END action. Only one card live, using the same left-anchored visual treatment as 05. |
| `final/07-match-win-loss.jpg` | Match-complete win/loss alternatives, correct totals and per-end scoring table, retry and quick/club match options (4 ends × 4 stones; 8 ends × 8 stones). Render one result card on left/over unused ice and retain the live house on the right; diagrams are not substitutes for the actual field. For a non-opening match, label the action Last stone challenge instead of retry when appropriate. |

## Layout at 1280 × 800

- Keep existing dynamic stage split: header y=0–84; main ice x=0–1280, y=84–576 (492 px); whole-sheet strip x=20–1260, y=586–714 (1240×128); compact controls y=724–800. Maintain existing camera projection, movement, scale and full-sheet map math. At other sizes use the same proportional structure and current responsive stage math, not a separate fixed image.
- Main scene is a right-house **close-up**, not a compressed drawing of both houses in the large view. Show both houses in the whole-sheet strip; map visible viewport and all relevant live stones from world coordinates. Rink boards and ice can be drawn as texture/background; keep camera motion and physics separate.
- House blue outer ring `#2B79B2`, white middle ring `#F1F8FA`, red inner ring `#D9584F`, white button `#F9FFFF`. Use exact existing metre radii 1.829 / 1.219 / 0.61 / 0.152 from the sheet rules, rings concentric. Thin cross/tee lines over rings. Avoid teal/plum ambiguity with stones, avoid excessive glare. 
- The close-up camera maps 0.145m stone radius to roughly 14 px in the 492px high view. Keep physical footprint and visual body consistent; **do not enlarge rock collision geometry for visual decoration**. Red round cap + white chevron and Gold square cap + dark double bars from the live renderer have priority at small scale. Emphasize only active/counting rocks with subtle outer cue that does not change their hitbox. Gold is the visual display name of the existing yellow team; retain internal team keys, rules and behavior.
- Two brush figures use existing sweep stations and animation; distinguish team uniforms, overlay subtle real shadow, handles and brooms visibly on the ice. Do not draw brush marks on unbrushed path. Historical trace must be distinguishable from predicted stop/guide; forecast is not guaranteed, not a forced path. Do not move the stone directly with input after release.
- Header: wordmark left, line-score table across central area, phase and large match score at right. Use completed end cells, total, hammer badge and both stone counts updated directly from the match; 4/8 ends and any X columns supported by responsive table sizing. Do not truncate actual extra-end scores. Current unplayed end shown as dash, completed non-scoring end as 0.
- Footer: six functional blocks. TURN x20–220; WEIGHT x230–465; DELIVER x476–640; SWEEP x650–825; ENERGY x836–1112; SOUND x1122–1260. Use relative layout when space changes. Weight name and integer reading directly from delivery; active vs inactive affordance obvious. Aiming: turn/weight/deliver available; sweep locked. Sliding Red: turn/weight/deliver locked; hold SPACE or button, release to lift; active teal border and pressed feedback. Low energy warning red but controls still work until zero. Spent: no sweep effect, brooms up. Opponent: Gold state, player locked. Modal: all underlying gameplay controls locked. Preserve keyboard/pointer behavior incl pointercancel/lostpointercapture/blur and existing sound toggle; style state, do not create extra mechanics.
- Result card to left of house, readable text, one clear primary action. Avoid putting a modal across the main scoring circle. When all stones settle, show actual counting stones and report; blank keeps hammer, scored end passes hammer, tie at planned end continues. Final match result offers retry/last-stone challenge and 4-/8-end options with actual line score. The split comparison plate is not a two-column simultaneous runtime card.

## Visual tokens

- Midnight `#071323`; panel `#10263B`; panel-alt `#142F48`; border `#264A63`; light `#F4FCFF`; secondary text `#9DB8CC`.
- Sweep cyan `#79E9F8`; Red `#F24F43`; Gold `#FFBF3F`; rink blue `#2B79B2`. Maintain actual renderer's stronger high-contrast team caps, codes, uniforms and shadow. Contrast should survive game screenshot downscaling.
- CSS system-ui, sans-serif; tabular numbers or monospace fallback. Bold headline/score/action; labels ~14px with 20–32px core actions/totals. Sharp dark broadcast chrome, fine borders, no giant marketing text or noisy overlays.
- Rink art is restrained: pale ice, clean boards, original wordmark, no real brands; simulation and brush marks should be visually more interesting than surrounding panels.

## How the game implements it

The images here are generated concept pictures, and the game loads none of them. Everything on screen is drawn by the code under `game/`:

| Part | Code |
|---|---|
| Ice, rings, lines and boards | `game/src/view/ice-surface.js`, colours in `palette.js` |
| Stones and team marks | `game/src/view/stone-art.js` |
| Sweepers and broom target | `game/src/view/sweepers.js`, the figures in `athlete.js` |
| Camera and its shots | `game/src/view/camera.js`, `shot-director.js` |
| Result plate | `game/src/ui/result-banner.js` |
| Brush trail | `game/src/view/brush-trail.js` |
| Aim guide, forecast, active and counting rings | `game/src/view/shot-guides.js` |
| Header, footer controls and ice cues | `game/src/ui/scoreboard.js`, `shot-controls.js`, `ice-cue.js` |
| Opening, end and match cards | `game/src/ui/card.js`, `messages.js` |
| Page and visual tokens | `game/index.html`, `game/style.css` |

Where the game differs from the plates: the broom target also carries a small turn arrow and the skip stands behind the house; the ice cue moves to the lower corner when a stone or its sweepers come near; the end card after the opening stone also offers a retry; the match card shows no small house diagram, because the live house stays visible beside it.

## Validation

- Preserve existing rule/physics behavior. Verify aim, release, player hold/release sweep, low and zero energy, opponent turn, sound, modal and restart with real inputs. Ensure each HUD cell is live; no baked score or fixed state.
- Check one true in-motion frame as the strongest representative view: two sweepers, rocks and complete right house, sweep effect and actual whole-sheet map. Distinct draw/Tie and take-out/WIN outcomes should show genuinely settled stones. A settlement image should demonstrate the end report and hammer transition, not another duplicate view of the same take-out.
- Inspect the rendered game at the expected reduced display size. Reference images are not the game's output; use the live rendered board and HUD for all game visual captures.

## File integrity

The plates in `final/`:

| File | Dimensions | Bytes | SHA256 |
|---|---:|---:|---|
| `final/01-aim.jpg` | 1280×800 | 238734 | `b22ddf8f32233ef2e7decd35115592a2f8c016948cc8dd1fdbf79b23f3eaa2c5` |
| `final/02-sweep-cover.jpg` | 1280×800 | 248846 | `82c4428efe721e0c2549c726e412bd41fbc3d045a9d549120c2fb7a721a347da` |
| `final/03-sweep-states.jpg` | 1280×800 | 206312 | `304c0443cc03f5fe81dcab56f15ce68ba72bb17e9266e3d9ce90b00db2ec398c` |
| `final/04-opening.jpg` | 1280×800 | 236816 | `4364b9c6c4ef1e18a4f033691a73d1c004cd07fff9ddeeaa4f6be498990d8ceb` |
| `final/05-end-extra.jpg` | 1280×800 | 231156 | `dbe4026f51f1c5f8116053fd1847c8755d36d1eef2e92b91b87dc78e848e61a2` |
| `final/06-end-variants.jpg` | 1280×800 | 160311 | `072aaf7cd77314d1dc1a6f9e9c2d4741989341016cfc4dc662651afac7d6b1ed` |
| `final/07-match-win-loss.jpg` | 1280×800 | 172911 | `8f5d9555b315b481ba5c58ed2cbd191d62dc04b556342d57696f9383f76a841f` |
