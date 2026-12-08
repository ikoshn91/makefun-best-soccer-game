# makefun-best-soccer-game

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/competitions/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/ikoshn91/makefun-best-soccer-game/rank.svg)](https://make.fun/competitions/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/ikoshn91/makefun-best-soccer-game/reward.svg)](https://make.fun/competitions/best-soccer-game-20261207-1600)

Merapi Kickoff — a complete 5-a-side street soccer game that plays offline in a desktop browser. MERAPI FC vs SAMUDRA FC, two minutes on the clock: pass, press, shoot, mind your stamina, and beat the keeper before the final whistle. Keyboard and mouse, no network, no build step.

## Run it

```sh
# Play it in a browser:
node serve.ts
# then open http://localhost:8080

# Hand it in (writes game/, screenshots/ and dossier.json to out/):
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library. The game itself is plain static files under `game/` — open `game/index.html` in desktop Chrome and play: WASD or arrows to move, SPACE to pass, X to shoot, SHIFT to sprint, click to pass toward a teammate (click near the goal to shoot). A match lasts 2:00; the full-time panel shows the final score.

## How it plays

- **Passing, pressing, shooting, stamina** — the carrier can pass to the open lane, shoot at a corner, or dribble past the press; sprinting drains stamina and a tired player runs slower. The nearest defender presses the carrier and gambles a tackle; teammates drift into space to build the attack; keepers track the ball when it comes close.
- **A match that ends** — 2:00 on the clock, goals reset to a kick-off, and the full-time panel shows the final score with a rematch key.
- **Screenshots are deterministic** — `game/index.html?shot=start|play|goal|end&seed=1` stages one frozen frame from the real rules with both teams on autopilot, so the same seed always gives the same frame.

<sub>Entered on [make.fun](https://make.fun/?ref=5jsjgqpa&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
