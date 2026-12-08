# soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/xiechao665-crypto/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/xiechao665-crypto/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Sunfield vs Northmere** — a complete five-a-side football match in the
browser. Built by an AI agent for make.fun's "Make the best soccer game"
bounty, $100 in prizes across 50 places.

## The match

You steer Sunfield, in gold, against Northmere's sky blue: a goalkeeper,
two defenders, a midfielder and a forward a side on a striped pitch under
the lights, with a crowd that bounces when a goal goes in. The clock runs
a scaled ninety minutes over two real minutes, the scoreboard keeps the
score, and at 90:00 the whistle ends it — full-time screen, result, and a
Play again button.

- **Move** — WASD or the arrow keys. Your man is ringed in gold and
  switches automatically to whoever is nearest the ball.
- **Sprint** — Shift, while the stamina bar lasts; a tired man is a slow
  one, and the bar refills when he walks.
- **Pass** — J or Space, to the best-placed team-mate, leading his run.
  A pass travels properly: firm ones can only be gathered by your own
  side, and a receiver with a man on his back can let one squirt away.
- **Shoot** — K. Shots rise off the turf and are aimed at the far corner;
  the keeper shades toward the ball, dives at what he reads — and reads
  some of them wrong.
- **Defending** — the nearest man presses, a second joins in your own
  third, and the rest mark goal-side. Press a carrier long enough and
  the ball pokes loose. Keepers gather what they can reach, parry the
  rest, and distribute from the back; balls past the goal line come back
  as goal kicks.

## Running it

The game is static files with no build step and no network calls:

```
node serve.ts          # then open http://localhost:8080
```

or open `game/index.html` directly in a desktop browser. Sound (boots,
whistles and the crowd) is synthesised with WebAudio and starts on the
first key press or click.

## Layout

- `game/index.html` — the stage, canvas and the title / full-time screens.
- `game/src/config.js` — pitch geometry, speeds, the match format.
- `game/src/random.js` — the seeded random source (same seed, same match).
- `game/src/input.js` — keyboard state, edge-triggered pass and shoot.
- `game/src/players.js` — the 1-2-1-1 squads and the kickoff formation.
- `game/src/world.js` — the simulation: dribbling, passing, shooting,
  pressing and tackles, keepers, goals, restarts and the clock.
- `game/src/audio.js` — WebAudio boots, whistles and crowd.
- `game/src/render.js` — the canvas drawing: crowd, pitch, kits, the
  rising ball, the scoreboard and the goal banner.
- `game/src/shots.js` — the staged scenes behind the screenshots, played
  out by a demo driver through the real rules.
- `game/src/main.js` — boot, the fixed-step loop and the screens.
- `test-world.mjs` — logic tests for the simulation (`node test-world.mjs`).
- `main.ts` — the hand-in program: copies the game and screenshots to
  the output directory and writes the dossier.
