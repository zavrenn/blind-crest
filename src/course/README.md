# Mountain Course data

The 60.72 km lap starts and finishes at the TT Grandstand on Glencrutchery Road (54.16834° N, 4.4772445° W).

## How the course is built

The [route](route.json) follows [OpenStreetMap relation 188240](https://www.openstreetmap.org/relation/188240). The centreline is smoothed through bends and adjusted at race junctions. Road widths are estimates.

Satellite data includes rooftops and vegetation, so [road heights](elevation.json) are estimates. The elevation profile is smoothed and corrected at crests, dips and bridges. The [surrounding terrain](../../public/terrain.bin) meets the road while retaining the local slope.

The map shows [buildings](buildings.json), [side roads](junctions.json) and [woodland](woodland.json). The model approximates building footprints with rotated rectangles. Ground colours and individual tree positions within woods are estimates.

## Sampling the road

In [`survey.js`](survey.js), `s` is the distance along the centreline in metres from the Grandstand.

- `position(s, offset)` returns `[east, elevation, south]` in metres. East and south are relative to the start. Elevation is above sea level. Positive offsets move right from the rider’s perspective.
- `width(s)` returns the estimated **half-width** from the centreline to the kerb.

<details>
<summary>Coordinates and file formats</summary>

The route uses a local transverse Mercator grid. Route and elevation values are control points for a periodic cubic B-spline, spaced every 4 m. They can lie off the road.

The terrain grid starts 15,360 m west and 22,528 m north of the Grandstand. Rows run west to east, starting at the north edge.

- **Terrain** stores 849 columns × 913 rows of signed little-endian 16-bit heights in decimetres, spaced 32 m apart.
- **[Land cover](../../public/landcover.bin)** follows mapped fields, forests, heath and water. The zlib stream stores two bytes per 8 × 8 m cell for hue and brightness.
- **[Vegetation](../../public/vegetation.bin)** stores relative greenness on the same grid at 16 m spacing. Each byte in the zlib stream represents one of 32 levels scaled to 0–255. The index blends the 2021 median (68%) and 90th percentile (32%) of NDVI from Sentinel-2. Values below 0.272 and above 0.892 are clamped before quantisation.
- **[Field boundaries and trees](../../public/pasture.bin)** are estimated from hedges, field outlines and woodland. Each record in the zlib stream contains four unsigned little-endian 16-bit integers. Boundary endpoints `[x1, z1, x2, z2]` count half-metres east and south from the grid’s northwest corner. Tree records use `[x, z, 0, type]`, where `0` means broadleaf, `1` conifer and `2` isolated tree.

</details>

## Sources and licences

Road geometry, buildings, junctions, railway alignment, vegetation, field boundaries and land cover © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Adapted from the [Geofabrik Isle of Man extract](https://download.geofabrik.de/europe/isle-of-man.html) and distributed under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).

Vegetation is resampled from [ESA WorldCover Sentinel-2 annual composites](https://registry.opendata.aws/esa-worldcover-vito-composites/), [Zanaga et al. (2022), ESA WorldCover 10 m 2021 v200](https://doi.org/10.5281/zenodo.7254221), tile N54W005. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. The vegetation layer is distributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Road elevations and terrain are adapted from [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM).

Elevation data produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
