# ShadeBench

**Which end of a bus shelter should get a shade panel?** A roof can cast much of its shadow onto the sidewalk beyond the people waiting. ShadeBench lets a transit planner compare the same roof with a panel at either end, counting only shade inside the waiting area.

[Open the live study](https://shadebench-urbanforge.vercel.app) and choose **Compare shelters**. No account or key required.

## Try a decision

At Sunset / Marion, the example uses a 3 × 2 m waiting area under a matching roof. For June 21, 2026 at 16:00–16:20 Pacific, look at the hatched area as you switch between alternatives.

| Proposal | Average shaded ground |
| --- | ---: |
| Roof only | 1.21 m² |
| Panel at A | 4.98 m² |
| Panel at B | 1.21 m² |

Panel A adds 3.77 m² on average. Its lowest sampled coverage is 4.96 m² at 16:02:30. Now choose **09:00**. Panel B leads with 4.57 m². If the goal is to serve morning riders, that changes where you would try the panel.

Use **New site** for another proposal. Measure the waiting rectangle, roof height and panel clearance. Enter the compass bearing from A toward B. Select a time sample to see where shade falls. **Copy comparison** saves the settings, option and sample in a URL fragment. Anyone with the link can see the coordinates. Avoid sharing sensitive locations.

## Why compare by time?

[Tucson shelter designers](https://www.lineandspace.com/work/integrated-shade-seat-city-of-tucson-bus-stops) describe studying sun paths around the seating. [An LA shelter supplier](https://www.outfrontjcdecaux.com/shadeanalysis) describes testing orientation and vertical elements. ShadeBench brings that question into early design discussions. Teams can check competing proposals under the same assumptions before a site visit.

## Method and limits

- The example location is [LA Metro GTFS](https://lacmta.github.io/gtfs-bus/) Route 4, stop 8024. All proposed dimensions and the opening illustration are hypothetical. The app does not survey existing shelters.
- [Temporal and SunCalc](src/lib/sun.ts) resolve Los Angeles time and solar direction at the midpoint of each five-minute interval. A wait with a sample below the horizon cannot be ranked.
- [Geometry](src/lib/geometry.ts) projects an opaque horizontal roof and a vertical end panel onto level ground. [Polygon clipping](src/lib/clipping.ts) merges overlapping shadows before intersecting them with the footprint. [Comparison](src/lib/comparison.ts) computes sample areas, their mean and the minimum. Between-sample changes can be missed.
- The diagram measures ground shade. Trees, buildings, clouds and the height of a seated person are outside the model. It predicts neither comfort nor temperature. Check site conditions, access, sightlines and structure separately.

## Run locally

Use a current Node.js LTS release with npm in the repository root.

```sh
npm ci
npm test
npm run dev
```

Open the local URL printed by Vite. Run `npm run build` for a static production bundle in `dist/`. Additional checks are `npm run lint` and `npm run typecheck`.

## Development and credits

The tricky cases were compass conventions, Pacific daylight saving time, and shadows overlapping the roof projection. Tests include opposite sun directions, duplicate polygons and URL round trips. A mobile review moved the plan switch clear of the drawing. Next we would mark out a rectangle on site, record shaded patches at the sample times and compare them with the predictions. Field accuracy and adoption remain untested.

Built for UrbanForge with React, TypeScript, Vite, SunCalc, the Temporal polyfill, polygon-clipping, Lucide and Fontsource. See [dependencies](package.json) and the [MIT license](LICENSE). The interface uses original Canvas and SVG drawings. Mobbin provided design references.

AI assisted substantially. Codex and OpenCode models helped with research, alternative implementations, geometry, interface code, tests, review and documentation. DeepSeek contributed the selected implementation and Qwen assisted with evaluation. The app runs deterministic calculations in the browser without a model service.
