# Blind Crest

A first-person, four-rider sprint on an original 1.87 km road course inspired by the Isle of Man TT. The race begins at 223 km/h. A competitive run takes about 29 seconds.

## Play locally

Use Node.js 22.20 or a compatible later release and a browser with hardware-accelerated WebGL 2. Run `npm ci` on a fresh checkout, then `npm run dev`. Open [Blind Crest](http://127.0.0.1:5188/). Models, textures and sound run locally.

| Input | Action |
| --- | --- |
| W or ↑ | Start and hold the throttle |
| S or ↓ | Brake |
| A / D or ← / → | Steer left or right |
| Q / E | Make small left or right corrections at 30% steering input |
| H | Show or hide the race HUD |
| Escape or P | Pause or resume |
| R | Return to the rolling start |

The HUD shows your position, the gap to the rider immediately ahead and elapsed race time. In first place you see your lead over second. A chevron appears on the left or right when a rider draws level on that side. In bend practice, coaching cues replace the standings.

Press H, use View on a standard gamepad or switch the HUD off in the start or pause menu for a clean view from the green light. The browser remembers the setting.

On a touch screen, hold Gas or Brake and steer with the arrows. Slide your thumb between them for smaller corrections. Landscape orientation gives the widest view. With the HUD off, the controls still respond in the same places, including pause at the upper right.

On a standard gamepad, use the left stick to steer and the right and left triggers for throttle and brake. Press A to start, Menu to pause or resume, and Y to reset. Disconnecting the active pad pauses the race.

Stay in the slipstream through the village. After the crest, roll off and brake just before the **100** boards. Aim for roughly 160 km/h at the first chevron. Release the brake, lean right and pick up the throttle as the bend opens. Allow space for No. 27 on the exit.

## Simulation and rendering

The road has a continuous centreline, elevation profile and camber. The bikes integrate at 180 Hz with interpolation for display. Throttle, drag, braking, lean and the available lateral grip determine the line. Shifting is automatic. Steering assistance follows shallow curves and falls away as lateral acceleration rises. No. 27 uses an independent line, braking point and speed targets. Touching the other rider can cost speed or end the race. Times are interpolated at the finish line.

This is a simplified motorcycle model with a sprung chassis, a ballistic jump and a helmet camera. The rider pose responds to lean, acceleration, braking and landing. The two engines, wind and mechanical sounds are synthesized using Web Audio.

Blind Crest uses Three.js r188 (`three@0.188.0`) with WebGLRenderer, a SunLight with two shadow cascades, HDR sky and environment lighting, custom road, coastal water and wheel shaders, and a native-resolution multisampled HDR render target. The camera pass meters exposure, isolates the bikes from the scenery's motion blur and applies ambient occlusion and lens effects.

## Checks

- `npm test` exercises both finishes, contact, steering, shifting, stopping, jump dynamics and simulation consistency across render cadences.
- `npm run build` creates the production site in `dist/`. Use `npm run preview` to serve it.
- In the development server only, [frame inspection](http://127.0.0.1:5188/?test=0) starts at a distance in metres. Keys 0–9 select positions, [ and ] step along the route, G drives a reference run, F freezes it, H toggles measurements and Shift+H toggles the race HUD. This tool feeds normal controls into the same simulation and is excluded from the production build.

## Credits

The four supplied frames and [onboard TT footage](https://www.youtube.com/watch?v=31RZ5wU-Fg0&t=410s) informed the camera framing and route. The meshes, liveries, vegetation, effects and sounds were made for this project.

The local sky, lighting and surface maps in `public/textures` come from [Poly Haven](https://polyhaven.com/license) under CC0.

- Greg Zaal and Jarod Guest — [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)
- Greg Zaal — [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy)
- Rico Cilliers — [Lichen Rock](https://polyhaven.com/a/lichen_rock), [Shrub 01](https://polyhaven.com/a/shrub_01) and [Grass Medium 02](https://polyhaven.com/a/grass_medium_02)
- Rico Cilliers and Rob Tuytel — [Island Tree 01](https://polyhaven.com/a/island_tree_01)
- Rob Tuytel — [Aerial Asphalt 01](https://polyhaven.com/a/aerial_asphalt_01), [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock), [Aerial Rocks 02](https://polyhaven.com/a/aerial_rocks_02), [Leather Red 02](https://polyhaven.com/a/leather_red_02), [Roof Slates 02](https://polyhaven.com/a/roof_slates_02)
- Charlotte Baglioni — [Grass Ground](https://polyhaven.com/a/grass_ground), [Leafy Grass](https://polyhaven.com/a/leafy_grass)
- Amal Kumar — [Mossy Stone Wall](https://polyhaven.com/a/mossy_stone_wall), [Rock Wall 08](https://polyhaven.com/a/rock_wall_08)
- Dario Barresi and Dimitrios Savva — [Bark Willow](https://polyhaven.com/a/bark_willow)
- Dimitrios Savva — [Road Damaged](https://polyhaven.com/a/road_damaged), [White Stucco 02](https://polyhaven.com/a/white_stucco_02)
