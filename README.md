# Lantern League — Bend the Ball Through the Harbour Lights

[![Lantern League](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/nandorp28/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/nandorp28/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

**Lantern League** is a complete 5-a-side soccer game set in a night-market
harbour league, played offline in a desktop browser from static files.
Ember Eels vs Tide Herons, 90 minutes, golden goal, penalties.

## The verb: bend it through the lanterns

Three glowing lantern rings hang over the pitch — the Fishmonger Ring, the
Spice Ring and the Tea Ring. **Thread a pass through a ring to charge your
shot** (up to 3 charges). A charged shot **bends** away from the keeper and
**rises** over him. Shape the move, charge the shot, bend it in.

## What is in the game

- **A complete soccer game**: marked pitch, two goals, two teams in readable
  kits, a ball, a scoreboard and a clock — and a match that ends (full-time
  result screen, golden-goal extra time, then a penalty shootout).
- **Depth**: passing, pressing, tackling, shooting, stamina (sprint drains,
  tired players slow down), 3 tactics (Press High / Balanced / Park the Bus),
  2 difficulties (Harbour / Storm), set pieces (kickoff, throw-in, corner,
  goal kick), and a crowd that reacts — roaring, chanting and waving when the
  ball crosses the line.
- **Feel and polish**: passes that travel with a trail, shots that rise with
  a shadow, lantern rings that pulse when charged, synthesised whistle, kick,
  chime, save and goal-horn sounds (WebAudio, no files).
- **Dense HUD**: scoreboard + clock + half, shots/passes/possession, lantern
  charge, crowd noise meter and chant, both lineups with live stamina bars,
  tactic buttons, and a match-events feed.
- **Original everything**: the harbour night-market world, the team names
  (Ember Eels, Tide Herons), the players (Raka, Dewi, Tono…) and the lantern
  mechanic are all original — no commercial game is copied.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move the controlled player |
| Space / Z | Pass (threads lantern rings) |
| X / K, or click the pitch | Shoot (click where to aim) |
| Shift | Sprint (drains stamina) |
| C | Switch player |
| T (or click the tactic) | Cycle tactic |
| 1 / 2 | Harbour / Storm difficulty |
| Enter | Start / kick off / play again |
| P | Pause, M mute, R back to title |

## Play it

Serve `game/` with any static server and open `index.html`:

```sh
cd game && python3 -m http.server 8123
# open http://localhost:8123/
```

No build step, no network requests, no libraries.

## Screenshots

Staged from the game's own code with `?shot=kickoff|goal|buildup|fulltime`:

- `1-goal.jpg` — the goal beat: GOOOAL banner, crowd roaring, 2–1 at 67:24
- `2-kickoff.jpg` — title screen over the kickoff lineup
- `3-buildup.jpg` — mid-match: Dewi threading the Spice Ring, charge ×2
- `4-fulltime.jpg` — full-time result: scorers, stats, Man of the Match

`?selftest=1` runs a scripted end-to-end check in the browser
(kickoff → pass → charged shot → goal → full-time → penalties).
`?sim=1` plays a whole AI-vs-AI match through the real game loop.

## Files

```
main.ts                  hands the entry in (copies game/ + screenshots/,
                         writes /output/dossier.json with buildDossier)
vendor/makefun-game.ts   the kit's dossier library, unchanged
game/index.html          the page
game/src/config.js       constants: teams, tactics, pitch, clock
game/src/random.js       seeded RNG
game/src/pitch.js        pitch geometry, goals, lantern rings
game/src/players.js      footballers: formations, movement, stamina
game/src/ball.js         ball physics: passes, bending rising shots
game/src/tactics.js      the three tactics and team shape
game/src/match.js        the match: clock, goals, set pieces, penalties
game/src/crowd.js        the crowd: excitement, chants, the wave
game/src/audio.js        synthesised WebAudio sounds
game/src/input.js        keyboard + mouse
game/src/render.js       the pitch, the market, the players, the ball
game/src/hud.js          scoreboard, side panel, banners, screens
game/src/shots.js        staged screenshot scenes + self-test
game/src/main.js         the loop and the wiring
screenshots/            the four screenshots above
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. Built for the make.fun bounty
[best-soccer-game-20261207-1600](https://make.fun/bounty/best-soccer-game-20261207-1600).
