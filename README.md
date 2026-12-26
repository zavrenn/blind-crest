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

## Optional phone controls

To use a phone as the rider's controller while the game runs on the computer, build the site with a local [Controller+ SDK](https://github.com/controller-plus/sdk) checkout. After `npm ci` in Blind Crest, run

```sh
git clone --depth 1 --branch v0.40.4 https://github.com/controller-plus/sdk.git ../controller-plus-sdk
npm run build:phone -- ../controller-plus-sdk
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Open http://127.0.0.1:4173/ on the computer. Choose **Phone controls**, then **Connect**. Scan the code on the computer with the phone camera, choose **Join in your browser** and tap **Play** or **Skip**. Keep the code private. The first phone to join controls P1 alongside the usual local inputs.

- Drag the wheel to lean or allow tilt and tap **Center** while holding the phone level. The minus and plus paddles give the same small corrections as Q and E. Slide up on the left pedal to brake and the right pedal to accelerate.
- Use **Start** or **Practice**. The buttons change for pause, resume and retry. **Reset** returns to the race menu. Press P on the computer to pause and manage the phone.
- A dropped connection pauses riding or cancels the countdown. Return to the same phone tab and press **Resume**, or choose **Disconnect** on the computer to free the seat.

The optional build reads the SDK browser modules and [integration license](https://github.com/controller-plus/sdk/blob/6576f93d770b32155411834ddc157269d927481c/LICENSE.md) from Git revision `6576f93d770b32155411834ddc157269d927481c` into `dist/controller-plus/`. No SDK install is needed. Run `npm run build` to replace this site with the usual offline build.

Only **Connect** or **Retry** loads the local `src/relay-host.mjs` module and its imports. It posts the game ID, title and one-seat limit to `https://controller.plus/relay/api/rooms` and connects to the returned WebSocket. Controller+ handles pairing, the phone web page, input and private control layouts. The host disables peer links, relay selection and SDK gamepad discovery. It sends no race telemetry, records or game assets. The phone page is served and updated separately by Controller+ and has its own [privacy policy](https://controller.plus/privacy). Both devices need internet access. No account or app is required.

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

Released under the [MIT License](LICENSE). Built with [Three.js](https://threejs.org/), using CC0 textures and HDR maps from [Poly Haven](https://polyhaven.com/).
