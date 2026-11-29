# Ember Clash — Two-Player Fighting

![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/uzytry/best-two-player-fighting-game-20261129-1200-entry/rank.svg)
![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/uzytry/best-two-player-fighting-game-20261129-1200-entry/reward.svg)
![Competition](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)

An original two-player fighting game for the [best-two-player-fighting-game-20261129-1200](https://make.fun) bounty. **Kira the Ember Fox** faces **Bram the Stone Giant** in a duel on a sunset rooftop — best of 3 rounds, 60-second clock, first to 2 round wins takes the rooftop.

## Play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open http://localhost:8080). No network request, no build step — plain static files.

- **Menu:** press `1` for VS CPU, `2` for two players (or click / press Enter for VS CPU).
- **Player 1 (Kira):** `A`/`D` move · `W` jump · `S` block · `F` punch · `G` heavy kick · `H` special fireball · `E` dash.
- **Player 2 (Bram):** `←`/`→` move · `↑` jump · `↓` block · `J` punch · `K` heavy kick · `L` special rock orb · `/` dash.
- `M` mute · `P` pause · `Enter` confirm.

## The fight

- **Moves with range:** light punch (fast, short), heavy kick (slow, long reach, big pushback), and a special projectile once the meter is full (50 meter, built by landing hits).
- **Block** to absorb a hit as 1 chip damage; **dash** to close distance or escape; **jump** to hop over a low attack.
- **Health bars** with a trailing damage lag, **special meters**, **round pips**, a **60-second timer** with a ring, **hit sparks, damage numbers, screen shake and hitstop**, and a **K.O.!** banner with the loser flat on the rooftop and the winner raising a fist.
- **Synthesized sound effects** (WebAudio, no audio files): thumps, whooshes, special charge, K.O. boom.

## Files

- `main.ts` — the make.fun program: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored `vendor/makefun-game.ts`.
- `game/` — the playable game: `index.html` plus ES modules under `game/src/` (`config`, `world`, `render`, `ai`, `input`, `audio`, `shots`, `main`). No libraries, no network.
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=menu|fight|special|ko&seed=N`): each plays the real rules forward with both fighters driven by the CPU brain, so every screenshot is a genuine render of the game's own code.
- `screenshots/` — 4 real renders: menu, mid-fight, special projectile, K.O.
- `serve.ts` — tiny static server for local play-testing.

## Screenshots

| | |
|---|---|
| ![Menu](screenshots/1-menu.jpg) | ![Fight](screenshots/2-fight.jpg) |
| ![Special](screenshots/3-special.jpg) | ![K.O.](screenshots/4-ko.jpg) |

## License

MIT — see [LICENSE](LICENSE).
