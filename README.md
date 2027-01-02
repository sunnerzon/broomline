# BROOMLINE

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/sunnerzon/broomline/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/sunnerzon/broomline/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**BROOMLINE — Every sweep changes the shot.** An original curling game for the desktop browser, seen from above. It opens on the last stone of a match you are losing 1–2, and then plays full matches against a rival skip. No build, no library, no network request.

## How it plays

**The last stone.** You are Red, in the final end, with the hammer and one stone. A guard blocks the straight line to Gold's shot stone.

- Draw round the guard and lie closer than Gold: 1 point, the match is tied and goes to an extra end.
- Take out Gold's shot stone and keep two reds counting: 2 points and the match.
- Miss: Gold wins.

The layout is fixed and no result is scripted. Every outcome comes from the stones at rest.

**Tactical challenges.** Three problems of one stone, two of two, and one that plays on into the final end. The goal is judged from the stones at rest, and each has at least two different ways, named on the ice with what they risk.

- *Around the Guard*: score exactly 1 with your last stone. Curl wide of the guards, which asks for exact weight, or take the other turn through the gap between them. Two points do not solve it.
- *Read the Ice*: an earlier stone has been thrown and swept, and its path is still polished. Score exactly 1 with your last stone. Go softer along that path, or take the other turn on the fresh side with more weight and more curl.
- *Double for the Win*: move Gold's scoring stone and score 2 or more. Hit it directly, or drive your own red stone into it.
- *Make Your Own Line*: two stones. The first one is swept to polish a lane, Gold really answers it, and the last stone can use the lane. Score 1 or more. It is an ordinary match joined three stones from the end: the same rival, the same ice, the same count.
- *Lane Trap*: two stones with Gold's between them. Sweep the first one long and it rests on the button, but the lane it leaves is there for Gold too. Solved when Gold's stone really ran 5 m or more on your lane and you still score 1 or more. Both are measured; Gold is told nothing. If it is not solved, the result says which half was missed and by what measure. When Gold did take the lane, *See your three stones again* plays your track, Gold's reply and your last stone once more by the same physics, with the distance and score of that very match.

**Does Gold really use your lane?** In *Lane Trap* the same first throw was played with the same dice for Gold on three sheets (`tests/records/lane-trap.json`, 8 dice; the game uses the first):

| Sheet | Gold's own plan, first dice | On the lane | Lies after it, first dice | Gold lies shot, of 8 |
|---|---|---|---|---|
| First stone not swept | draw CW to the tee | 0 m | Gold 4 | 8 |
| Swept: Red on the button and a lane | draw CW onto Red, down the lane | 13.6 m | Gold 2 | 8 |
| The same stones, only the polish wiped off | draw CCW onto Red, other side | 0 m | Red 1 | 2 |

Only the last two rows differ by the ice alone; in the first the red stone lies elsewhere as well. On wiped ice Gold changed its turn with 7 of the 8 dice and its target with the other; its lane shot repeated there step for step left Red lying 1 with 7 of 8. Red's answer back down the lane (weight 60, clockwise, broom 1.05 m up) scored 37 times in 40 with a rough aim, the other side 28 in 40. Repeating the first throw with the same sweeping is no answer: with the game's dice it leaves Gold 1, hit weight down the same line makes Red 2. That answer depends on where your first stone came to rest: with the sweep begun anywhere from 16.3 to 15.5 m out it makes Red 1 or 2, except for a stretch of about 10 cm near 15.9 m, where it leaves Gold 2. Sweeping is not the only way to score here: of 128 unswept first throws tried, 81 also left Red a last stone worth 1 or more at least 9 times in 10. The trap is a problem set for its own sake, not the best way to play the end.

**When you sweep, not only how much.** In *Double for the Win*, sweep your stone for two seconds or more and the result offers *Same throw, swept late* (or *early*): the same stones, broom, weight, turn and ice, and as many steps of sweeping, begun at another place. If the stone stops, or leaves play, before it has been swept as long, both real times are shown. Both throws are really played, and *See both side by side* shows each with the stone it ran into, its count, score and hammer, and a small sheet with the stretch where the brooms were down. At weight 74, clockwise, broom on the centre line, with 500 steps (5.0 s of the stone's own time, about 2 s on the clock):

| Brooms down | From the tee | First stone hit | Count | Match |
|---|---|---|---|---|
| Early | 28.0 to 16.4 m | Gold guard | Gold 1 | lost 1:3 |
| Late | 16.0 to 6.5 m | Gold's shot stone | Red 3 | won 4:2 |

Early sweeping keeps the stone straighter from the start, and it runs into the guard; swept late it has already curled clear. Of the 9 throws within weight 1.5 and broom 5 cm, 6 are likewise lost early and won late. By hand the start and length vary by a frame or two; the board shows what was really swept, and in the third screenshot the early sweep, held by a real key, ran from 27.3 to 15.9 m. Only the sweeping time is equal: the crew has had different time to recover when the stone stops.

**Call your contact.** Also in *Double for the Win*: one set throw (weight 74, clockwise, broom on the centre line), two routes to name first and then sweep yourself. A route lights only when the stone really met the named stones in that order, Red scored 2 or more, and you swept at least a second of the stone's time. Another contact, no sweep, a repeat thrown by the page and slow practice light nothing; both routes at full speed make 2 of 2.

| Route | What it meets | The skill | Brooms down, measured | Count |
|---|---|---|---|---|
| Direct | Gold's shot stone first | sweep early and hold the line past your own red; too long and it hits the guard | 25.0 to 20.4 m | Red 3 |
| Wick | brushes your own red, then Gold's shot stone | let it curl and sweep late; unswept it scores only 1 | 4.7 to 1.6 m | Red 3 |

Neither pays more: they are two techniques. Direct is much the easier, with a start anywhere over some 20 m of ice; for the wick to score 3, 2 seconds of sweeping must begin within about 1.5 m, some 0.4 seconds on the clock. Begun later it scores 1, or 2 again from about 2.9 to 2.0 m, which lights the route as well. Direct is the way in; the wick is the step up in timing. The band on the ice suggests where to begin: it says *Get ready* 1.5 m before, *Sweep now* inside and *Past band* after it. It is advice only: a later sweep may still be tried, the result tells whether it began before, in or past the band, and only the contact, the count and the sweeping decide. Slow practice runs the clock at a third near that band and changes no physics.

After a last stone that ran on polish, the result offers *Same throw, fresh ice*: the same stones, broom, weight, turn and sweeping on ice nobody has swept. *Same throw, polished ice* then repeats it on the ice it really ran on. *See both side by side* puts the two finished throws next to each other at one scale, each with its own ice, path, count, distances, match score and hammer. In the browser test, an unswept last stone on the player's own lane stops 0.12 m from the tee and scores 1. The same throw on fresh ice stops 0.62 m away and Gold scores 2. In a challenge Gold's hand is seeded, so the same first stone meets the same reply.

*One or the Hammer* starts in the end before the last: Red leads 2:1, holds the hammer and has one stone, with Gold on the tee. Tap Gold away and stay, and it is 3:1, but Gold throws last in the final end. Hit hard so that both stones roll out, and it stays 2:1 with the hammer still Red's. The final end is then played in full against the ordinary rival, and only winning the match solves it. The point is the safer stone. Thrown with a rough aim (weight within 3, broom within 10 cm), the tap scored 100 times in 100 and the blank came off 72 times, the other 28 giving Gold a steal. Neither choice is promised to win: with the game's own skip calling both sides, Red won 56 of 65 final ends begun at 3:1 without the hammer and 59 of 63 begun at 2:1 with it. That is a small sample of the computer against itself, not of people playing.

A miss can be retried at once. The challenge board lists all six with their goals and, through a window on the rink, shows the chosen one as it really lies; Last stone, Quick 4×4 and Club 8×8 start from there too. It counts what has been solved until the page is closed. A match left between two ends for the challenges can be resumed from the list.

**The match.** 4 ends of 4 stones a side, or 8 ends of 8. The rival rehearses draws, guards and take-outs on the same physics, with its own hand error, and picks by the score, the hammer and the stones left. Ends count by the sport's rules: only the closest side scores, the scoring side gives up the hammer, a blank end keeps it, and a tie goes to an extra end. Distances within 1 mm measure as level: if the closest stones of both sides are level the end is blank, and a further stone level with the rival's best does not count. A free guard zone protects early guards (the first 3 stones of a short end, the first 5 of a long one).

**Sweeping.** Sweeping lowers friction and curl, so the stone runs further and straighter. The crew has energy for a little under half a draw; once it is spent, the brooms stay up until the next stone. Swept ice stays polished until the end is over, losing a little after every stone. The blue lane on the ice is that polish, stronger where there is more of it, read from the same grid the stones run on, and named *Old track* while you aim or slide; what is being swept right now shines white over it with cyan edges. In numbers: full polish takes 5% off the friction and 22% off the curl. The dashed line and ring ahead of a running stone show where it would stop if nobody swept from now on.

On the last stone of a match, while sweeping still decides the count, two landings are shown instead: where the stone stops if you keep sweeping and where it stops if the brooms come up, each with the count and the match score it would lead to. Both are played out ahead on copies by the same physics and crew; the score at the top changes only when the stones are at rest.

## Controls

| Action | Mouse | Keyboard |
|---|---|---|
| Place the broom | move | ↑ ↓ (Shift for fine steps) |
| Weight | press and pull left, wheel for fine steps | ← → |
| Turn | right-click or the turn button | Q, E, or T to flip |
| Throw | let go | Enter |
| Sweep | hold SWEEP | hold Space |
| Faster slide | | hold F |
| Map and line score, with the rival's call | the map button | N |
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
sh tests/run-all.sh                             # rules, ice memory, challenges, last-stone views, whole matches
node tests/play-in-browser.mjs takeout          # real mouse and keyboard; needs Playwright
node tests/play-club-match.mjs                  # a whole club match, 8 ends of 16 stones
node tests/play-for-the-title.mjs sweep         # a whole match to a level last stone; `leave` lifts the brooms
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`play-in-browser.mjs` also takes `draw`, `miss`, `sweep-late`, `states` (every state of the sweeping controls), `challenges` (the fourth screenshot, taken after three are really solved), `own-line` (the two-stone challenge, both lanes, each repeated on fresh ice), `lane-trap` (the first screenshot, from the replay after Gold has really taken the lane and been answered; not swept, it does not take it), `hammer-one` and `hammer-blank` (a point or a blank end, then the final end to its finish), `old-track` (a last stone on polish an earlier one left), `picture-compare` `picture-double` (an earlier picture, now in `captures/`) and `timing` (each takes a picture, `timing` the third screenshot), `timing-late` (the same comparison begun from the late sweep), `calls` (an earlier picture, now in `captures/`: wrong route, no sweep, practice, then both routes) and `call-direct` and `call-wick` (each route nine times at full speed, the key early, on time and late) and `match`. `tools/map-last-stone.mjs` maps every delivery of the opening problem to its result.

`play-club-match.mjs` takes the second screenshot, in end 5 of a club match with a fixed seed: 128 stones thrown, Red's by mouse and swept with Space on a planner's advice, Gold's by the ordinary rival. After every end it checks that one side at most has scored, that the line score adds up to the score and that the hammer went the right way; at each of Gold's stones it compares the panel and the call with the match and Gold's plan.

`play-for-the-title.mjs` takes an earlier cover, now in `captures/`. It plays a whole quick match with a fixed seed, throwing loosely on purpose when ahead, to a last stone at 2:2. Swept on, Red wins 3:2; with the brooms up, Gold wins 5:2. In the final end Red's four stones are set ones, each thrown and swept for real: the broad blue track in the picture is what the third of them left, and the white lane edged in cyan is the last stone's own. Both endings are played out and must match what the picture says.

## Design

The hall is the Northern Lantern, home of the Last Rock Club: graphite and steel-blue boards with pale and amber lamps, a lantern over crossed brooms on the wall behind the house, narrow stands, and a thin northern light outside the boards only, so that blue on the ice always means polish. Red wears a wide white yoke and a brimmed cap, Gold a navy chevron and a knitted one. After a hit, the count shows where each struck stone stood, how it went and, crossed out, which ones left play; a double takeout is named only when two rival stones have really gone.

The camera is always straight overhead. It shows the full width of the sheet for aiming and sliding, moves in just before a hard hit, on to the next one, and for the count, and scales evenly, so stones and rings keep their true sizes. The map appears while aiming and while a stone is far from the house.

`design/curling-r2-1230/` holds the mock-ups the screens follow; `design/final/` and `design/championship/` are earlier ones. All are generated concept pictures and references only: none is a screenshot and none is loaded by the game. The rink, stones, sweepers, trails and sound are generated by the code in `game/src/`, with no image or sound files. The pictures in `screenshots/` and `captures/` are captures of the running game; `captures/` is not part of the hand-in, and `tests/records/` keeps the raw lines of the full-speed sweeping samples and of the runs behind the second and fourth screenshots.

## Known issues

- Played in headless Chromium at 1280×800. At 1024×640 and 1920×1080 only the layout was checked. Other browsers, touch screens and a real graphics card: not verified.
- The sound is synthesised and its levels were measured, but nobody has judged it by ear: not verified.
- Weight is pulled to the left, so a press very close to the left edge leaves no room for a hard throw.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
