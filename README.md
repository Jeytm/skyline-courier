# Skyline Courier

[![Best Flight Game](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![Rank](https://make.fun/badge/best-flight-game-20261126-0057/Jeytm/skyline-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![Reward](https://make.fun/badge/best-flight-game-20261126-0057/Jeytm/skyline-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A courier-pilot game over a dusk river valley, built for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261126-0057).

## The game

You fly a little orange courier plane through a river valley at dusk. Three
sorties, three different decisions:

- **Harbour Run** — deliver 3 parcels to lit pads along the valley.
- **Ring Rally** — thread 8 golden rings over the old town. No cargo, just nerve.
- **Storm Courier** — 4 parcels through gusting wind, with fuel burning faster.

Flying rewards throttle and turn discipline: rings pay fuel and points, a soft
landing refuels and repairs the hull, and clipping a rooftop or the ground
hurts. The HUD shows altitude, airspeed, heading and vertical speed, with a
compass strip, an artificial horizon, and fuel / hull / throttle gauges.

## Controls

| Key | Action |
| --- | --- |
| W / S | Throttle up / down |
| Arrow Up / Down | Climb / descend |
| Arrow Left / Right | Bank (turns drift the heading) |
| Space | Drop a parcel over a lit pad |
| Shift | Boost |
| P | Pause |
| R | Fly again after a sortie ends |
| M | Mute |
| 1 / 2 / 3 or mouse click | Pick a sortie on the menu |

## Play it

Serve `game/` with any static server and open `index.html` in desktop
Chrome — the game is plain static files and plays with no network request:

```sh
node serve.ts   # serves game/ at http://localhost:8080
```

Screenshots live in `screenshots/` (the first by name is the cover):
`1-play.png` is mid-flight over the lit city with a ring ahead,
`2-land.png` is the final approach to Runway 09, and `3-start.png` is the
title screen with the three sorties.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json` with the vendored
`vendor/makefun-game.ts` library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Originality

Skyline Courier is an original game: its own idea, art, sounds (all
synthesised with WebAudio — no audio files) and names. It copies no
commercial game.
