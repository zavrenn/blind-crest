# Mountain Course data

The route starts at the TT Grandstand on Glencrutchery Road (54.16834° N, 4.4772445° W). Coordinates are in metres east and south of the start. Elevations are in metres above sea level.

The route and elevation arrays contain periodic cubic B-spline control points at four-metre intervals along the 60.72 km lap. Sample the road with `survey.js`. The control points themselves can lie off the road.

- [Route](route.json) — © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). Derived from [relation 188240](https://www.openstreetmap.org/relation/188240) in the [Geofabrik Isle of Man extract](https://download.geofabrik.de/europe/isle-of-man.html). The road was projected onto a local transverse Mercator grid, smoothed through bends and adjusted at race junctions. The combined horizontal scale of the control points and the sampler is about 1.00028, accounting for elevation over the full lap.
- [Elevation](elevation.json) — Adapted from the [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM). The satellite surface includes buildings and vegetation. Road heights are estimates, with smoothing and local corrections for crests, dips and bridges.

[Buildings](buildings.json), [side roads](junctions.json) and [woodland](woodland.json) are derived from the same OpenStreetMap extract and distributed under the Open Database License. Building footprints are approximated with oriented rectangles. Distances along the course are in metres, with positive lateral offsets to the rider’s right.

[Land cover](../../public/landcover.bin) uses field, forest, heath and water boundaries from the same OpenStreetMap extract under the Open Database License. Colours are estimates. The zlib stream contains two bytes per cell for hue and brightness, from west to east in rows starting at the north edge of the terrain grid. Each cell covers eight metres square.

[Field boundaries and trees](../../public/pasture.bin) are estimated from the same OpenStreetMap hedges, field outlines and woodland areas under the Open Database License. Tree positions within woods are sampled. Each record in the zlib stream contains two points in half metres east and south of the grid’s northwest corner, stored as four unsigned little-endian 16-bit integers. A zero in the third slot marks a tree, with the last value indicating broadleaf (0), conifer (1) or isolated tree (2).

[Surrounding terrain](../../public/terrain.bin) uses the same Copernicus DEM. The grid is smoothed and adjusted near the road to follow its elevation while retaining the slope across it. It starts 15,360 m west and 22,528 m north of the start. It contains 849 columns and 913 rows of signed little-endian 16-bit heights in decimetres, spaced 32 m apart.

Elevation data produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
