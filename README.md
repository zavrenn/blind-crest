# Blind Crest

First-person motorcycle racing on a 60.72 km recreation of the Isle of Man TT Mountain Course.

**[Play the demo](https://blind-crest.zavrenn.workers.dev/)** · [Run the full game locally](#run-locally)

![Helmet view of riders 27 and 64 accelerating past the Grandstand](docs/grandstand.webp)

## Your first race

Choose **Quick Race** to line up against three rivals. On your first visit, **Bray Hill** is already selected.

Hold **W**, **RT** or **Gas** through the countdown. The bike launches at green and shifts automatically. On a keyboard, steer with **A/D**, brake with **S** and use **Q/E** for small corrections.

## Races

All ten races are open from the start. Each Sector combines two consecutive Sprints. Allow about **17:20** for the **Full Course**.

| Sector | First Sprint | Second Sprint |
| --- | --- | --- |
| Western Valleys (5:40) | Bray Hill (3:10) | Glen Helen (2:30) |
| Northern Villages (6:15) | Ballaugh Bridge (3:00) | Ramsey Hairpin (3:20) |
| Mountain Road (5:40) | Mountain Mile (2:25) | Creg-ny-Baa (3:15) |

Your browser saves your selection, race bests and four split times per Sprint. After your first finish, each split shows the difference from your fastest time there in the same event. A negative time means you went faster.

On the results screen, the splits open where you lost the most time. Use the arrows to compare splits, then choose **Practice** to ride the selected stretch with a flying start. **Best combined** adds up your quickest splits across completed runs.

Watch the rider numbers. **27** likes to cut back for a stronger exit, **8** carries speed through sweepers and **64** defends the inside. A rider you’ve just passed may follow you into the slipstream and try to take the place back.

Choose **Rivals** on the grid or **Rival pace** in Assists. Auto starts at 94% and uses your gap to the middle rival at the finish to set the next race. You can also fix the pace between 75% and 98%. The setting stays fixed from lights to flag. Braking decisions vary between starts and repeat in a replay.

<details>
<summary>Controls, riding assists and replays</summary>

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Choose a race | ← / → | ← / → format, ↑ / ↓ race |
| Start or skip the intro | Enter / Space | A |
| Throttle / brake | W/S or ↑/↓ | RT/LT |
| Steer | A/D or ←/→ | Left stick or D-pad |
| Pause / resume | Esc / P | Menu |
| Return to the grid | R | Y |
| Toggle the HUD | H | View |
| Choose a practice section | M | X on the grid, LB in paused practice |
| Retry practice | B | X |
| Watch replay from results | V | LB |
| Replay a duel when available | C | RB |
| Review splits from results | ← / → | ← / → |
| Jump to the last 600 m | Enter | A |
| Leave replay | Esc | B |

On touchscreens, hold **Gas** or **Brake** and slide between the arrows to steer. The controls still work with the HUD hidden.

Open **Assists** before a race or while paused (**RB** on gamepad) to choose which cues appear.

**Line assist** helps you follow the bends and leave room alongside. Switch it off for direct lean control from the next race or practice start. Hold the stick at the lean you want, or tap **Q/E** for small changes. Release to bring the bike upright. Allow time for the front wheel to steer briefly outward as you start a turn.

Braking deep into a bend can push the front wide. Ease the brake as you lean in. If the rear steps out under power, ease the throttle and give the tyre time to grip again.

- **Entry** gives the target speed at turn-in. **Apex** gives the speed at the tightest point.
- A longer white bar calls for harder braking.
- One white chevron warns of a closing rider. Two lime chevrons mean a bike is alongside.

The duel replay starts before a clean pass and returns to the results after the exchange. Replays are available until you leave the results screen or start another ride.

</details>

<details>
<summary>Practice a corner</summary>

Press **B** on the grid to practise the selected section. For the default **Quarterbridge** run, brake between the **300** and **250** boards, aim for about **75 km/h** and accelerate as the corner opens.

For another section, open **Practice** and pick a preset, tap the map or enter the start and finish distances. From a paused race, the suggested start is 200 m behind you. Each section has its own best time.

</details>

## Run locally

Use Node.js 22.20 or a compatible later version and a browser with hardware-accelerated WebGL 2.

```sh
npm ci
npm run dev
```

Open [the local game](http://127.0.0.1:5188/).

- `npm test` runs the test suite.
- `npm run build` creates the production build in `dist/`. Serve it with `npm run preview`.

<details>
<summary>Frame inspection and benchmarks</summary>

These links require the development server. Inspection runs leave personal bests unchanged.

- [Inspect a frame](http://127.0.0.1:5188/?test=0). Set `test` to a distance in metres from the Grandstand. Press **J** to jump, **[** or **]** to step, **G** to ride and **F** to freeze. **H** toggles measurements and **Shift+H** toggles the HUD.
- [Inspect a race](http://127.0.0.1:5188/?test=0&race=sprint-1&pace=0.94). Use `sprint-1` through `sprint-6`, `sector-1` through `sector-3` or `standing` for a full lap.
- [Watch the outside pass on Mountain Mile](http://127.0.0.1:5188/?test=41980&race=sprint-5&pace=0.965&rivals=95.7&seed=23241&rate=0.25). Press **G** to ride. Set `rivals` to a percentage and reuse the same `seed` to repeat the field’s braking decisions.
- Benchmark the reference rider for [14 seconds](http://127.0.0.1:5188/?test=0&grid&pace=0.94&bench=14&cpu) or [a full lap](http://127.0.0.1:5188/?test=0&grid&pace=0.94&bench=1200&cpu). After 12 warm-up frames the panel reports frame times and rendering costs. Remove `&cpu` to sample GPU timings where supported.

Compare runs at normal speed with the tab active and the same render resolution. Use `&rate=3` to stress scenery loading.

</details>

## How it works

The simulation runs at 180 Hz. The helmet camera responds to lean, braking and suspension travel. Three.js renders the road as scenery loads ahead of you.

The [course model](src/course/README.md) uses OpenStreetMap roads and Copernicus elevation data. Road heights, widths and buildings are approximations.

[MIT license for the code](LICENSE) · [Credits and licenses](public/licenses.txt)
