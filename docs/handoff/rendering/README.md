# SOCTools rendering audit

15 December 2026 · Local study of MockTools revision `4ead7b4f3b77234c7414259c17352acd7589a3a1`

## Office cities

The current login, both profiler builds and the offline comparison share [114 city centers with public sources](../../soctools_login/corporate-cities.json). The previous 366 markers generated 3,305 decorative lights. The new set generates 1,087 after the land mask. All three detail levels retain those lights. Full detail still uses 22,241 land dots.

Use [Citi Careers](https://jobs.citi.com/search-jobs) to find candidates. The list follows vacancies and includes retail roles. Keep a city when another public source documents an office, headquarters, campus, technology hub or operations center there. For example, [employee facilities](https://www.citibenefits.com/Well-Being/Fitness-Centers) support Irving and [Citi Poland](https://www.citigroup.com/global/about-us/global-presence/poland) identifies the Olsztyn center. A branch listing or a job alone is insufficient. Public records span several years. This sample illustrates the design and cannot establish current occupancy or complete coverage.

Use one approximate city center per entry. Keep addresses, internal records and employee details out of the register. The simulation draws 12 blue routes between cities and 12 red routes from land to cities, with regional coverage for Europe and Asia. The site loads bundled geography only. Source links stay in the documentation.

To revise the selection, edit the register and run the following from the checkout root.

```powershell
node tests/sync_globe_cities.cjs
node --test tests/globe.test.mjs
```

Run the [renderer checks](../../../tests/render_audit/README.md) and review any change to the expected light count in `tests/render_audit/field.json`. Compare the opening, Europe and Asia angles at the same size and speed. Check the image through the remote client as well as on the workstation.

**Local comparison.** Four paired four-second Chrome runs used the candidate login at 2560 × 1271 and 1× scale. The mean time to submit a draw fell from 1.68 to 1.52 ms. Both sets averaged about 30 draws per second. The new set had one interval over 50 ms. Separate 60-transition samples at each of the four starting views averaged 46,440 changed pixels per frame before and 47,178 after. The opening view improved while other routes covered more of the screen. The sample shows a small saving in browser work and no consistent reduction in moving pixels. Remote delivery remains unmeasured.

**Historical measurements.** The study tables and saved results below use 366 cities. Use revision [ba77307](https://github.com/Nycto89/mocktools/commit/ba77307544f64167c00a7153b269412801073fb4) to replay that workload. Both current profiler builds use the smaller set so a renderer comparison keeps the geography constant.

## Run the comparison

**Start with the candidate.** Use the [preview Python environment](../../../README.md#run-the-preview) from the root of the clone. Stop an older profiler first. Run the following with that environment active.

```powershell
python tests/profile_render.py --candidate
```

Open the [rendering check](http://127.0.0.1:8765/). Verify **Candidate** at the top and in the copied summary. A normal Django restart alone will leave this separate profiler unchanged.

| Question | Where to test | What to look for |
| --- | --- | --- |
| Does pacing improve on the original design? | **Remote comparison** → Original | Watch automatic rotation, drag and release, then switch to Tools and watch all four waves. |
| Did Wireframe improve? | **Start check** or [interactive sample login](http://127.0.0.1:8765/login/) | Watch diagonals as they cross the rim. Record stalls separately. |
| Does speed help with motion breakup? | **Detail & speed** → A, then **S** | Keep full detail. Compare normal and half speed for both screens. Press **S** again before changing density. |
| Do fewer dots or shorter trails help? | **Detail & speed** → A/B/C | Compare 100%, 75%, 50% at the same speed. Reset to A before switching questions. |
| Is the browser missing updates? | **Start check** then **Compare renderers** | Copy each summary before closing. Review the [measurement definitions](../performance.md#compare-rendering-on-a-workstation). |

For the control, stop the profiler with Ctrl+C, run `python tests/profile_render.py` without the flag and reopen the check. Confirm **Baseline**. Repeat in the same sized foreground window. The regular app stays unchanged. Both servers offer the **same** [standalone detail experiment](../../../tests/render_check/detail.html), which also runs offline by opening the file directly. The flag controls only the app fixtures used by the timed and remote checks. The detail page uses its own experimental renderer regardless of the flag.

No Node, Three.js, FFmpeg, browser driver or remote client adjustment is needed for the manual tests. The profiler uses the existing Python preview packages. For automated checks see the [test guide](../../../tests/render_audit/README.md). The [raw measurements](results/) contain synthetic scenes only. Keep any workstation observations private.

## Engineering decision

Keep the original login globe, rotating dots, all sites, the four Binary waves and the 30 FPS target. Test the scheduling, wireframe and wave changes in an isolated preview. Keep the new globe WebGL2 path confined to the comparison for now. The larger moving surface makes that choice consequential for remote viewing. No package or workstation change is required to run the [standalone comparison](../../../tests/render_check/detail.html).

The earlier experiment changed two things at once. The baseline login caches its Canvas terrain between small turns. The 4ead7b4 detail page at A repaints a WebGL2 land layer on every turn. They also differ in layout. Switching from the site to A changed the renderer and update cadence before any detail was removed. Comparing A with C answers the density question **within that experiment**. Comparing either to the site requires controlling these differences. The site count also excludes decorative lights. A responsive browser can still show rough motion at the viewer.

## What changes in a frame

| Layer | Work at full detail | Decision |
| --- | --- | --- |
| Stars | 2,134 static positions in SVG. The brightest 44 repeat at two glow widths. | Keep. No per-frame position updates. |
| Land | 22,241 background dots at A, 16,716 at B, 11,144 at C in the seeded Chrome test. The coast, graticule, boundaries, shading and rim are separate. | Keep the original density. Rotate dots with the land. |
| Site lighting | 366 sites × 12 samples gives 4,392 potential lights. The map mask kept 3,305. Each is another point with position and brightness. No per-light timer. | Batch with terrain in the comparison. Keep all lights at every density. |
| Markers | 366 geographic positions tested for visibility. Visible dots are separate from decorative lights. Active endpoints receive halos. | Keep all sites. No change to routing or access data. |
| Traffic | 24 simulated routes in the tested scene. Flight paths, trace segments, packets, pulses and glows move independently. | Keep timing and endpoints. Half speed affects automatic rotation alone on the globe. |
| Wireframe | 420 diagonals across 14 bands plus geographic paths. Diagonals were dropped as soon as one endpoint crossed the rim. | Project shared vertices once and clip crossing segments to the rim. |
| Binary ocean | Four crests, trailing rows, changing characters, color, fade and position. The visible 2560 × 394 region includes a 2560 × 234 drawing buffer aligned along the bottom. | Cache the spatial terms of each wave. Preserve all four colors and shapes. |
| Scheduling | The two app scenes share the same 30 Hz gate. The app can skip callbacks even if the underlying source has no long gap. | Test a bounded tolerance for uneven arrivals. Preserve pause, manual rotation and hidden-page behavior. |

The 3,305 count is global. The original detail page still projected these points in JavaScript and issued roughly 2,750 individual rectangle fills per moving update near the opening view. At 30 updates/s, that is about 82,500 calls/s. The new comparison sends 25,546 instances in **one WebGL2 draw for this layer**. Paths, labels in the interface, site markers and traffic still have their own work. Canvas fallback retains the original separate fills. The batch may give very small edge and overlap differences because of blending order.

Startup now reads the 1440 × 720 mask once per comparison instead of three times. Turning the globe uses one large image copy instead of two. The square WebGL2 surface covers the globe with edge padding, reducing the test buffer from 1,411 × 1,042 to 866 × 866 at the wide size. Pixel scale is unchanged. The visible globe canvas keeps its original size. Changing trail depth reuses streams and buffers. Context loss updates the fallback message.

## Scheduling and visual discontinuities

[Replay data](results/comparison.json) cover 57 one-minute callback sequences, each replayed three times, and 2,201 fixed input rates from 20 through 240 Hz. Each replay feeds exactly the same timestamps to each gate. The counts below are gaps **over 50 ms**.

| Input | Already in callbacks | Original output | Trial output |
| --- | ---: | ---: | ---: |
| 30 Hz, even | 0 | 0 | 0 |
| 30.1 Hz, even | 0 | 6 | 0 |
| 30 Hz, ±12 ms sinusoidal arrival offset | 0 | 52 | 0 |
| 20 one-minute traces near 30 Hz with ±10 ms random offsets, summed once each | 452 | 3,387 | 452 |
| 31 Hz, even | 0 | 60 | 60 |
| 32 Hz, even | 0 | 120 | 120 |

The original 20 ms minimum interval and early-arrival test rejected some valid callbacks. The new gate accepts intervals down to 12 ms when the input is close to 30 Hz and limits sustained updates to 30.5 Hz in the sweep. This trades some extra draws during jitter for fewer self-induced stops. The lowest observed interval was 13.15 ms. On the 90 and 144 Hz jitter traces, P95 spacing increased by about 0.95 and 0.09 ms respectively. Above 30.5 Hz the gate again targets 30. It cannot invent intermediate display opportunities. These are constructed traces. The remote session's actual callback timestamps are unknown.

The wireframe test swept 7,200 angles at a 430 px radius and 28° tilt. The largest one-step change in a diagonal's visible length fell from 121.43 to 5.04 CSS px. That fixes a discrete pop. Fine wire lines still affect about 1,953 tiles per frame in the composed sample. The wireframe remains a poor stand-in for an easier remote scene.

For each of the app and standalone wave samplers, 1,350 frames across five size/scale combinations produced byte-identical floating-point inputs for 2,824,200 crest samples and 1,812,786 glyph records. This validates the math at matching times. The clock can change when those times are sampled.

## Measured local cost

Chrome ran foreground scenes in separate headless pages at 1× pixel ratio. The local browser issued roughly 165 animation callbacks per second. Each live sample used a 900 ms warm-up after setup followed by about four seconds of observation. No screenshots or readbacks ran inside those timings. The app fixture measures CPU time issuing drawing work. The standalone fixture observes canvas clear to the next microtask. Compare like rows within each fixture. Neither timer includes a wait for display or remote delivery.

| Final standalone run | Shipped mean → trial mean | Shipped P95 → trial P95 |
| --- | ---: | ---: |
| Globe, 2560 × 1271 | 1.95 → 1.29 ms | 2.5 → 1.6 ms |
| Binary, 2560 × 1271 | 0.92 → 0.67 ms | 1.2 → 0.9 ms |
| Globe, 960 × 980 | 1.97 → 1.33 ms | 2.4 → 1.6 ms |
| Binary, 960 × 980 | 0.37 → 0.30 ms | 0.5 → 0.4 ms |

All eight final samples stayed near 30 draws/s with no interval above 50 ms. The wide results translate to about **34% less globe submission time and 27% less Binary submission time** for the comparison. Remote smoothness was outside the test. The measured absolute reductions were 0.66 and 0.25 ms.

### Where the time went in the site fixture

| Controlled variation at 2560 × 1271 | Mean per update |
| --- | ---: |
| Published cached Canvas login | 1.86–1.90 ms |
| Canvas terrain refreshed on every turn | 2.95 ms |
| Full turns, native WebGL2 terrain and separate Canvas city lights | 1.78–1.90 ms |
| Same, batch the lights | 1.35 ms |
| Also skip the extra image copy during motion | 1.30 ms |
| Also restrict the WebGL2 surface to the globe | 1.21–1.32 ms |
| Batch and reuse the original map cache | 0.98 ms |
| Four Binary waves, before and after spatial precomputation | 0.81–0.86 → 0.65–0.71 ms |

Batching produced the largest clear change in the full-turn experiment. The few hundredths of a millisecond between later steps are small enough to be run variation. The fastest cached version still steps terrain more slowly than packets. At the initial wide rotation speed, the cache crosses the 0.55 px threshold about every second update, even while traffic advances 30 times a second. That can produce uneven visual motion with a flat draws/s figure. The profiler candidate retains the existing app cache for now. A crop-only variation had one 118 ms gap. One separate-light native run had a 149 ms gap. Short samples cannot rule out stalls.

### Three.js

The local harness loaded Three.js r187 from disk and verified one instanced draw. It used the same point data, camera, shaders and Canvas overlays. The first comparison retained separate city lights and yielded roughly 1.87–1.95 ms with Three.js. We repeated in reverse order with the full batch, crop and direct copy. Three.js took 1.36 and 1.36 ms. Native WebGL2 took 1.24 and 1.32 ms. All four batched runs were near 30 draws/s. There is no measured benefit to adding Three.js for this pass. A complete scene rewrite was outside this comparison.

[Wide timings](results/live-2560.jsonl) · [Half-screen timings](results/live-960.jsonl) · [Browser harness](../../../tests/render_audit/bench/bench.cjs) · [Experiment definitions](../../../tests/render_audit/bench/variants.cjs)

## How much of the picture changes

A changed pixel has at least one RGB channel that differs by 8 or more on a 0–255 scale. A touched 16 × 16 tile contains at least one such pixel. These tiles are an analysis grid. They do not represent a measured remote session encoder. Removing one layer at a time exposes its effect, including overlap with other layers. The results cannot be added together.

| Isolated layer test | Changed pixels per update | Touched tiles |
| --- | ---: | ---: |
| Full-turn globe with separate lights | 66,572 | 1,494 |
| Omit decorative lights | 62,507 | 1,494 |
| Omit site markers | 66,757 | 1,494 |
| Omit the field of background land dots | 26,402 | 1,305 |
| Omit traffic | 59,134 | 1,384 |
| Omit graticule | 64,938 | 1,239 |
| Omit internal borders | 66,268 | 1,494 |
| Hold surface still, keep traffic | 5,425 | 140 |
| Binary ocean | 20,432 | 899 |
| Hold character choices constant | 19,365 | 885 |
| Omit trails | 10,429 | 387 |
| Omit bright crests | 10,069 | 603 |

These are [60 transitions on the canvas alone](results/layers-2560.jsonl). Removing decorative lights saves about 6% of the changed pixels while touching the same number of tiles. Site markers hide a small amount of motion under them. Removing them can even increase the count. The office review improves which cities the illustration represents. Changes in remote image quality need a separate visual check.

### Composed page and encoding cross-check

The [composed samples](results/pixels-2560.jsonl) use the browser's final page crop, including styling. We advanced 30 deterministic frames at 30 Hz and measured the 29 transitions. Globe crops were 1411 × 1042. Wave crops were 2560 × 394. Each separate clip includes a keyframe. The [encoder proxy](../../../tests/render_audit/bench/capture.cjs) used x264, CRF 20, veryfast, zerolatency, YUV 4:2:0 and GOP 120. Results depend on that choice and the short opening view. These bytes cannot be converted into a remote session bandwidth or quality prediction.

| Scene | Changed pixels | Tiles | One-second encoded bytes |
| --- | ---: | ---: | ---: |
| Published site, cached Canvas globe | 45,819 | 1,031 | 1,241,511 |
| 4ead7b4 detail A, globe | 66,338 | 1,496 | 1,314,298 |
| 4ead7b4 detail C, globe | 47,163 | 1,494 | 1,194,459 |
| Site fixture, full-turn batched globe | 66,211 | 1,496 | 1,299,036 |
| Same globe, half automatic rotation speed | 39,115 | 1,295 | 1,230,023 |
| 4ead7b4 detail A, ocean | 15,170 | 727 | 383,890 |
| 4ead7b4 detail C, ocean | 12,646 | 572 | 346,928 |
| Site fixture, optimized Binary | 15,164 | 726 | 375,590 |
| Same Binary, half speed | 7,717 | 426 | 297,388 |

Halving land density reduced changed pixels by 29% yet touched only two fewer tiles. This fits the reported improvement in clarity with persistent choppiness. Full-detail half speed reduced changed pixels by 41% on the globe, while the encoded sample shrank just 5.3% against full-turn normal speed and under 1% against the existing cached globe. The half-speed ocean reduced touched tiles by 41% and encoded size by 20.8%. It is the better candidate for a remote visual test. Keep the original speed by default until assessed.

## Handoff and acceptance

Review the [candidate modules](../../../tests/render_audit/candidate/static/) individually against the same paths under [static](../../../static/). They are frozen test fixtures for the shared clock, wave calculations and Wireframe. They are served at the usual module URLs only when the profiler starts with `--candidate`. Keep test files and simulated data out of production. Browser experiments do not change the regular sign-in, app preferences or the deployment.

The [original review patch](SOCTools-rendering.patch) targets **4ead7b4**. It contains the three app changes and the updated detail HTML. This checkout already contains the revised HTML. Running the tests requires no patch. For an engineering review of the three app changes alone, this read-only check can be run from the clone root.

```powershell
git apply --check --exclude=tests/render_check/detail.html docs/handoff/rendering/SOCTools-rendering.patch
```

### Tests and limitations

- [Clock replay](../../../tests/render_audit/clock.mjs), [wireframe sweep](../../../tests/render_audit/wire.test.cjs), [wave data equivalence](../../../tests/render_audit/crests.cjs), [work counters and forced context loss](../../../tests/render_audit/checks.cjs), [speed isolation](../../../tests/render_audit/pace-test.cjs) and [offline and served pages](../../../tests/render_audit/detail.cjs) cover the changes. The [seven-scene test](../../../tests/render_audit/profile.cjs) verifies fixture contents and report labeling.
- Local Chrome checks included 960 × 980, 1440 × 900 and 2560 × 1271, plus WebGL2 blocked at 1280 × 900. Tests exercised keyboard rotation, pause, inactive scenes, disabled WebGL2 and context loss. At half speed, 30 controlled updates rotated 0.75° instead of 1.5°. The waves reached the same glyph positions in twice the time.
- The original isolated study also ran the application, synthetic audit, motion, renderer and integrated demo tests. The remote-comparison fixture runs locally. See [reproduction instructions](../../../tests/render_audit/bench/README.md) for the optional layer, Three.js and encoding experiments. The raw timing file preserves repeated runs. The final standalone comparison uses the last matching rows at each width.

### Acceptance worksheet

Compare baseline and candidate in direct and remote sessions. Use the same browser size, scale and initial camera. Record startup separately from at least 30 seconds of settled animation. Repeat in reverse order. Compare search, opening a tool, dragging the globe, fine detail and motion. Use a private copy of the worksheet. No screen recording is required.

| Session | Build | First 5 seconds | Settled globe and wireframe | Digits in motion | Input response | Gaps over 50 ms |
| --- | --- | --- | --- | --- | --- | --- |
| Direct | Baseline | | | | | |
| Direct | Candidate | | | | | |
| Remote | Baseline | | | | | |
| Remote | Candidate | | | | | |

Promote a change only after direct use stays clear, remote motion improves across repeated sessions, endpoints and manual interaction remain intact, and disabled WebGL2, background tabs and reduced motion continue to work. When the viewer sees stutter while the browser draws steadily, use approved session diagnostics if available to distinguish composition, encoding, transport, decoding and display. The profiler cannot observe those stages.

These short local measurements leave long-session stability, other GPUs, production concurrency and final remote image quality open for validation.
