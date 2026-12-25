# Blind Crest

[Play in your browser](https://blind-crest.zavrenn.workers.dev/) · [MIT license](LICENSE)

Race No. 27, No. 8 and No. 64 from a helmet camera on an original 1.87 km road course inspired by the Isle of Man TT. The rolling start puts you in the village at 223 km/h. A competitive run takes about 29 seconds.

## Run locally

Use Node.js 22.20 or a compatible later release and a browser with hardware-accelerated WebGL 2. From the repository root, run

```sh
npm ci
npm run dev
```

Open [the local game](http://127.0.0.1:5188/). All game assets are served locally.

## Controls

| Keyboard | Action |
| --- | --- |
| Enter or Space | Start or resume |
| W or ↑ | Start and hold the throttle |
| S or ↓ | Brake |
| A / D or ← / → | Steer left or right |
| Q / E | Make small left or right corrections at 30% steering input |
| B | Practice the bend from the menu or retry it during practice |
| H | Show or hide the race HUD |
| Escape or P | Pause or resume |
| R | Return to the rolling start |

**Gamepad** — Use the left stick or D-pad to steer, RT for throttle and LT for braking. Press A to start, X to practice, Y to reset, Menu to pause or resume, and View to toggle the HUD. Disconnecting the active gamepad pauses the race.

**Touch** — Hold Gas or Brake and steer with the arrows. Slide your thumb between them for smaller corrections. Landscape orientation gives the widest view. With the HUD off, the controls still respond in the same places, including pause at the upper right.

The HUD shows your position, elapsed time and gap to the rider ahead. When you lead, it shows the gap to second place. Side chevrons warn you when another rider draws level. The browser remembers your HUD setting.

## Getting through the coastal bend

Stay in the slipstream through the village. After the crest, roll off and brake just before the **100** boards. Aim for roughly 160 km/h at the first chevron. Release the brake, lean right and pick up the throttle as the bend opens. Allow space for No. 27 on the exit.

Press **B** from the start screen to practice just this section. You start at speed on the approach to the crest, with coaching cues in place of the standings.

## Simulation and rendering

- The simulation runs at 180 Hz and interpolates the bikes between physics steps for display. Each rival chooses a line, braking point and passing side. A light brush can cost speed, while a hard impact can end the race.
- The motorcycle model combines automatic shifting, drag, tyre grip, suspension travel and a ballistic jump. Steering assistance follows shallow curves and fades as lateral acceleration rises. The rider and helmet camera respond to lean, acceleration, braking and landing.
- Three.js r188 renders the course with WebGL 2, two shadow cascades, HDR lighting and custom road, water and wheel shaders. The camera pass meters exposure and separates the bikes from the scenery’s motion blur.
- Web Audio mixes four synthesized engines, wind and mechanical noise with intake and breathing samples.

## Development

- `npm test` runs the simulation, controls, HUD and rendering tests.
- `npm run build` creates the production site in `dist/`. Use `npm run preview` to serve it locally.
- [Frame inspection](http://127.0.0.1:5188/?test=0) is available only on the development server. Set `test` to a distance in metres. Keys 0–9 select checkpoints, [ and ] step along the route, G drives a reference run, F freezes it, H toggles measurements and Shift+H toggles the race HUD.

## License

The game code is released under the [MIT License](LICENSE). Built with [Three.js](https://threejs.org/), using CC0 textures and HDR maps from [Poly Haven](https://polyhaven.com/).

See [Mountain Course data](src/course/README.md) for OpenStreetMap and Copernicus credits and licensing.
