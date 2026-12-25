# Mountain Course data

The route starts at the TT Grandstand on Glencrutchery Road (54.16834° N, 4.4772445° W). Coordinates are in metres east and south of the start. Elevations are in metres above sea level.

The two arrays contain periodic cubic B-spline control points at four-metre intervals along the 60.72 km lap. Sample the road with `survey.js`. The control points themselves can lie off the road.

- [Route](route.json) — © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). Derived from [relation 188240](https://www.openstreetmap.org/relation/188240) in the [Geofabrik Isle of Man extract](https://download.geofabrik.de/europe/isle-of-man.html). The road was projected onto a local transverse Mercator grid, smoothed through bends and adjusted at race junctions. Horizontal distances were scaled by 1.0003 to match the lap length including elevation.
- [Elevation](elevation.json) — Adapted from the [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM). The satellite surface includes buildings and vegetation. Road heights are estimates, with smoothing and local corrections for crests, dips and bridges.

Elevation data produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
