# Blind Crest

[Play in your browser](https://blind-crest.zavrenn.workers.dev/) · [MIT license](LICENSE)

Race No. 27, No. 8 and No. 64 on the Isle of Man TT Mountain Course. Choose a Sprint, a Sector combining two consecutive Sprints, or the full 60.72 km lap from the Grandstand. Every race starts from rest with all four riders on the grid.

## Choose a race

**Quick Race** starts the highlighted event. The first visit opens on Bray Hill. Your browser saves your last selection and a separate personal best for each race. All ten races are available from the start.

The map traces the selected route while the riders wait on the grid. Use the speaker button to hear their engines in the menu. With reduced motion enabled, the preview stays still and Quick Race goes straight to the countdown.

Hold **W**, **RT** or **Gas** to build revs. The clutch holds the bike still as the three red lights come on. Keep the throttle open through green to launch.

| Sector | First Sprint | Second Sprint |
| --- | --- | --- |
| Western Valleys · 5:40 | Bray Hill · 3:10 | Glen Helen · 2:30 |
| Northern Villages · 6:15 | Ballaugh Bridge · 3:00 | Ramsey Hairpin · 3:20 |
| Mountain Road · 5:40 | Mountain Mile · 2:30 | Creg-ny-Baa · 3:15 |

The Full Course takes about 17:25 at race pace. Each estimate comes from a separate simulated race, so a Sector includes just one standing start.

After a race, choose **Race again**, **Watch replay**, **Practice** or **Race menu**. Replays run from the green light. For a close finish, skip to the last 600 m. The replay is available until you leave the results or start another ride.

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
| ← / → | Browse races on the starting grid |
| Enter or Space | Start, skip the grid introduction or resume |
| W or ↑ | Start and hold the throttle |
| S or ↓ | Brake |
| A / D or ← / → | Steer left or right |
| Q / E | Make small left or right corrections at 30% steering input |
| M | Choose a practice section from the menu, pause or results |
| B | Start or retry the selected section, initially Quarterbridge |
| H | Show or hide the race HUD |
| Escape or P | Pause or resume |
| R | Return to the starting grid |
| V | Watch the last race from results. Enter skips to the finish and Escape returns to results |

**Gamepad** — On the grid, move left or right for the format and up or down for the race. Use the left stick or D-pad to steer, RT for throttle and LT for braking. Press A to start or skip the intro, Y to reset, Menu to pause or resume, and View to toggle the HUD. Disconnecting the active gamepad pauses the race. Press LB on race results to watch the replay, A to skip to the finish and B to return.

Press X to choose a practice section or retry the current one. Use LB to change sections from a paused or completed practice run. RB opens riding assists before the race or while paused. In either menu, move up or down to select a control, left or right to adjust it, A to confirm and B to return. Gates move in 100 m steps. Hold LB for 1 m or RB for 1 km.

**Touch** — Hold Gas or Brake and steer with the arrows. Slide your thumb between them for smaller corrections. Landscape orientation gives the widest view. With the HUD off, the controls still respond in the same places, including pause at the upper right.

The HUD shows your position, elapsed time and gap to the rider ahead. When you lead, it shows the gap to second place. The map rotates with your direction of travel and opens out at speed. Pause for the full course.

Open **Assists** before a race or while paused to choose the map, corner preview, recommended speeds, braking, turn-in, acceleration, speed and gear, and proximity warnings independently. H hides the HUD without changing your saved choices.

The distance, recommended speed and lime ring on the map point to the same place. Aim for **Entry** speed at turn-in, then **Apex** speed at the tightest part of the bend. The arrow lights up when it’s time to turn. A smaller arrow previews the next bend in a sequence.

**Brake soon** gives advance notice. When **Brake** appears, a longer white bar means stronger braking is needed. A single white chevron warns of a rider closing on that side. Two lime chevrons mean a bike is alongside.

## Riding the opening section

Hold the throttle as the red lights come on. The clutch feeds in automatically at green. Stay on the throttle down Bray Hill and leave room to land after Ago’s Leap. On the approach to Quarterbridge, brake between the **300** and **250** boards. Aim for about 75 km/h, hold right as the road turns and accelerate as it opens up.

Press **B** from the start screen to practice Quarterbridge. The run starts at speed on the approach and ends as you exit the corner.

For another section, select **Practice** or press **M**. Pick a preset, tap the map to move the start or enter the two distances in kilometres to the nearest metre. Opening the picker during a paused race sets up a run starting 200 m back. Each pair of timing gates has its own best time. Use **B** to retry with the same starting conditions.

## Simulation and rendering

- The simulation runs at 180 Hz and interpolates the bikes between physics steps for display. Each rival chooses a line, braking point and passing side. A light brush can cost speed, while a hard impact can end the race.
- The motorcycle model combines automatic shifting, drag, tyre grip, suspension travel and a ballistic jump. Steering assistance follows shallow curves and fades as lateral acceleration rises. The rider and helmet camera respond to lean, acceleration, braking and landing.
- Three.js r188 renders the course with WebGL 2, two shadow cascades, HDR lighting and custom road and wheel shaders. Roadside scenery loads in sections as you ride. The camera pass meters exposure and separates the bikes from the scenery’s motion blur.
- Web Audio mixes four synthesized engines, wind and mechanical noise with intake and breathing samples.

## Development

- `npm test` runs the simulation, controls, HUD and rendering tests.
- `npm run build` creates the production site in `dist/`. Use `npm run preview` to serve it locally.
- [Frame inspection](http://127.0.0.1:5188/?test=0) is available only on the development server. Set `test` to a distance in metres. Press J to jump to another distance, 0–9 for opening checkpoints or [ and ] to step along the route. G drives a reference run, F freezes it, H toggles measurements and Shift+H toggles the race HUD.
- [Moving benchmark](http://127.0.0.1:5188/?test=0&bench=14) runs the reference rider after loading. Set `bench` to a duration in seconds. After 12 warm-up frames it records display intervals, draw calls, thousands of triangles and CPU submission times by pass. GPU timings use asynchronous WebGL timer queries when available. Compare at the same drawing buffer size with the tab active. Try 0 m for the pack, 1800 m for braking and 43900 m for open mountain roads.
- [Standing-start lap](http://127.0.0.1:5188/?test=0&grid&pace=0.94&bench=1200) starts at green with the clutch pulled in and runs to the results screen. Add `&cpu` to omit timer queries or `&rate=3` to stress streaming at triple speed. Use normal speed for frame comparisons.
- [Sprint inspection](http://127.0.0.1:5188/?test=0&race=sprint-1&pace=0.94) accepts `sprint-1` through `sprint-6`, `sector-1` through `sector-3` or `standing` for the full lap. Distances use the Grandstand as the origin and clamp to the selected race. Inspection runs leave personal bests unchanged.

## License

The game code is released under the [MIT License](LICENSE). Built with [Three.js](https://threejs.org/), using CC0 textures and HDR maps from [Poly Haven](https://polyhaven.com/).

See [Mountain Course data](src/course/README.md) for OpenStreetMap and Copernicus credits and licensing.
