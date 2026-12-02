# ember-ridge-gp

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/nullurl/ember-ridge-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/nullurl/ember-ridge-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Ember Ridge GP — an original top-down circuit racer. Four cars, three laps of a winding ridge circuit you can read in a single screenshot: a checkered finish line, a lap counter, a live speed readout, boost pads on the straights, and grass that slows you off the road. Three rivals — Vex, Mira and Juno — run their own racing lines and top speeds, so the field stays close all the way to the flag. Brake early for the hairpin, ride the cyan chevrons, and don't drift wide onto the grass.

- **Play:** `↑`/`W` accelerate, `↓`/`S` brake and reverse, `←`/`→` or `A`/`D` steer, `P` pause, `M` mute. Mouse: hold to throttle, steer toward the pointer. `Space` starts and restarts.
- **Race:** 3 laps, 4 cars. Lap counter, position, race time and best lap sit on the top bar; speed in km/h sits bottom-right with a speed bar. Crossing the checkered line starts the next lap; finishing all three ends the race with your place, total time and best lap.
- **Feel:** hard steering at speed drifts the tail out and leaves skid marks, boost pads fire a cyan burst, off-track grass drags your top speed down, and rival cars bump you when you lean on them.
- **Tech:** plain static files under `game/`, no build step, no network. `game/index.html` opens in desktop Chrome and plays offline. Sounds are synthesized with WebAudio — no audio files.

Built for the [best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000) on make.fun.

## Run it

```sh
cd game && python3 -m http.server 8080
```

Then open http://localhost:8080 in a desktop browser.

---

<sub>Entered on [make.fun](https://make.fun/?ref=9xrvxpg6&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
