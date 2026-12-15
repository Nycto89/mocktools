# Performance review for the Web port

[Web handoff](web-redesign.md) · [Measurement script](../../tests/measure_preview.py) · [Setup](../../README.md#verify-the-reference)

Preserve the target application's existing loader and cache boundaries while comparing the new UI. Keep the first visual change small enough to measure separately. A faster server response alone cannot explain a slow animation or a delayed input.

## Compare rendering on a workstation

See the [rendering audit](rendering/README.md) for the timing and layer study, test conditions and comparison worksheet. Use `python tests/profile_render.py --candidate` to try the revised clock, Wireframe and Binary calculations in this check. Use the command below for the baseline. Restart the process when switching builds. The report identifies each build.

The [Detail & speed](http://127.0.0.1:8765/detail/) link opens the same isolated WebGL2 experiment in either build. It also [runs from disk](../../tests/render_check/detail.html). Keep A selected and press S to change only speed. Restore normal speed before trying B or C. A is the full-detail experiment. The regular login uses cached Canvas terrain.

Use a fresh terminal in the checkout with the same Python environment as the preview. No browser driver, additional packages, database or running Django server are required.

```powershell
python tests/profile_render.py
```

If your environment is in `.venv` and is inactive, use `.\.venv\Scripts\python.exe tests/profile_render.py` on Windows. Open [the local check](http://127.0.0.1:8765/) in the browser being evaluated. If the port is occupied, add `--port 0` and use the address printed in the terminal. Stop the server with Ctrl+C.

1. Use the same monitor, browser, window size and zoom for both runs. Keep the check visible with one preview active. Select **Start check**. The test deliberately plays animations. Press Escape to cancel. A tab switch or resize discards the current run.
2. Let all seven scenes finish with your normal workload. Repeat in the same tab when the machine is quieter. Compare the two runs using **View previous**. Repeat any surprising result before drawing conclusions.
3. **Copy summary** copies the selected run's numbers only. If clipboard access is unavailable, the text is selectable. The check retains the last two complete runs in page memory. Refreshing clears them. There is no upload or results endpoint. Keep workstation details, traces and screenshots private.

The check renders fresh sample Login and Tools pages in memory and serves them with the checkout's own scripts, fonts and styles on a separate loopback port. Each scene waits for fonts, warms up for 900 ms and samples for four seconds. This excludes initial page load and server latency. The controls are disabled while a scene plays.

| Compare | What to look for |
| --- | --- |
| Globe paused → moving → Wireframe | Longer gaps only while moving suggest animation work. Improvement in Wireframe points to the filled globe and dots. Both moving views still project and draw the map and traces. |
| Ocean hidden → Binary still → Binary moving | A sharp still image that degrades in motion suggests checking timing and compositing. If it is soft while still, compare the canvas scale against the browser pixel ratio and inspect the glyphs. |
| Binary moving → Particles | Particles uses animated SVG, so there is no canvas redraw count. Compare callback gaps and visible motion. |
| Normal workload → quieter workload | A repeatable improvement at the same window size is evidence of contention. A difference confined to one scene is a reason to profile that renderer. |

**Callbacks/s** counts browser animation callbacks. **P95 gap** is the 95th percentile of elapsed times between callbacks. Lower is better on the same display. Also check the count above 50 ms. The browser may deliver callbacks at a different rate from the display.

**Draws/s** counts clears of the visible canvas. Each current painter clears once per update. The moving globe and Binary both target 30 redraws per second. **P95 draw** estimates the synchronous work from the visible clear until the next microtask. **Canvas scale** divides the canvas backing width by its displayed width. A dash means no matching measurement. These are browser-side indicators. They cannot measure GPU completion, transmitted frames or perceived sharpness.

## Remote comparison

**Check direct and remote use before accepting a display change.** A browser can draw steadily while a viewer sees blurred characters or uneven motion. The profiler has no access to the remote display stream.

1. Start `python tests/profile_render.py` on the computer running the browser. Restart this process after updating. Open [Remote comparison](http://127.0.0.1:8765/remote/) or choose it on the profiler home page. It uses local sample data and leaves the regular site and saved preferences alone.
2. Use **Original**, **Flow**, **Steady**, then **Still**. Try them again in reverse order. Each change restarts the same sample. Only one scene runs at a time. Match browser size and zoom between sessions. Note the first few seconds separately from the settled picture. On Tools the hint identifies the active renderer.
3. In **Globe**, watch the land dots and moving packets for 10 seconds. Drag, release and use the arrow keys. In **Tools**, watch the digits where the waves cross. Type `prettify`, press Enter and close the sample dialog. Only the comparison controls and sample interactions are enabled. No tool runs.
4. Repeat over the normal remote connection and any other supported delivery path. Keep a private note for each combination of screen, mode and connection. Rate fine detail, motion at rest, manual rotation and input response separately. If available, compare the session's actual frame rate, codec and latency in the approved support tools. Leave workstation policy and user settings unchanged.

| Mode | Globe | Binary ocean |
| --- | --- | --- |
| Original | Automatic rotation, live routes and manual rotation | Four moving waves and changing characters |
| Flow | Continents, borders, city lights and routes move across a fixed dot pattern and longitude grid. | Four waves of light travel through larger stationary digits. Each position shows the strongest passing color. |
| Steady | The camera holds between manual turns. Routes, packets and arrival pulses stay live. | The four wave shapes stay in place. Highlights travel along them and the leading digits change. |
| Still | Paused until manually turned | Fixed image with the normal dialog opening |

Flow and Steady are experiments in the profiler only. The animated modes target 30 FPS with the same backing pixel ratio. Still starts selected when the browser requests reduced motion. No remote-session detection or new display preference is needed. Original and Steady now use the same WebGL2 selection and fallback as Tools. Earlier versions of this comparison used Canvas for both.

**How to decide.** Start with Original and Flow. Look for a clear coastline in motion, attached traces, readable digits and responsive dragging. If Steady looks clearer, weigh that benefit against losing automatic rotation and wave travel. If even Still looks soft, inspect scaling and remote delivery before changing the animation. If typing or controls lag in Still, investigate that delay independently.

Keep a proposed default in review until real users can read the screen, follow the packets and use search and dialogs comfortably across the supported connections. A good result on a direct desktop alone leaves the remote case open. Recheck the actual application after integrating any change. Restore the original presentation if it regresses. Ordinary users should never have to select a connection type.

### Local evidence and limits

One synthetic Chrome run at 2560 × 1271 CSS pixels and 1× scale used identical simulation times at 30 Hz. A changed pixel had a difference of at least 8 in any RGB channel on a 0–255 scale. A 16 × 16 tile counted once if any pixel in it changed. A separate test encoded the same screen regions against a solid dark background (`#060d1b`), without manual interaction. Binary used WebGL2. The ocean sample includes the full host height to keep character margins comparable.

| Region and mode | Changed pixels per update | Changed tiles per update | Encoded bytes over 4 seconds | Reduction from Original |
| --- | ---: | ---: | ---: | ---: |
| Globe 1411 × 1042 · Original | 47,196 | 1,048 | 4,507,390 | — |
| Globe · Flow | 20,570 | 762 | 2,746,453 | 39% |
| Globe · Steady | 5,428 | 140 | 682,759 | 85% |
| Binary 2560 × 394 · Original | 20,432 | 899 | 1,238,018 | — |
| Binary · Flow | 603 | 20 | 951,129 | 23% |
| Binary · Steady | 560 | 20 | 430,257 | 65% |

Small changes in brightness below the pixel threshold can still contribute to the encoded size. Flow and Steady illustrate this in the Binary rows. Flow also changes both character size and motion. Use the renderer comparison to isolate WebGL2 from typography.

With the [optional browser test setup](../../README.md#verify-the-reference), run `node tests/remote.cjs http://127.0.0.1:8765/` to check interactions, isolation and 60 frame differences per scene. The separate lab encode used 120 frames per scene, H.264 via libx264, YUV 4:2:0, CRF 20, veryfast, zerolatency, four threads and a 120-frame keyframe interval. The odd globe width was padded by one pixel. The profiler needs no encoder.

These numbers describe isolated artwork and one encoding configuration. They cannot predict session bandwidth, delivered frame rate, latency or visual quality. Confirm all four with the real delivery path before rollout.

## Compare renderers

Use the same local check and choose **Compare renderers**. This separate 25-second test plays five scenes at the same 30 FPS target. It uses browser features and the libraries already in the checkout. No new packages, browser flags or policy changes are required. Only the local check can force a renderer or try the globe worker.

| Scenes | Change under test | Decision |
| --- | --- | --- |
| Globe · Canvas and Worker | The same globe, seeded routes, camera motion and resolution. The worker paints an OffscreenCanvas and accepts one frame at a time. | Look for steadier movement and fewer long gaps. Check the return time as well as the main-thread savings. |
| Binary · Canvas and WebGL2 | Identical glyphs and positions. WebGL2 sends all visible characters in one batch. | Look for steadier movement. Faster submission alone says little about the clarity of the text. |
| Binary · Larger | Canvas with larger characters, wider spacing and fewer rows. | Compare legibility against Binary · Canvas, especially during remote movement. If this helps, the typography change can be made independently. |

**P95 spacing** and **Gaps > 50 ms** in this comparison measure time between drawing updates or worker replies. The standard check uses animation callbacks for its gaps. Compare rows within the same test. **P95 main** measures how long the main thread spends issuing work. **P95 return** includes the time until the worker answers. The two times are equal for synchronous calls. Neither includes a forced GPU wait or a measure of remote video quality.

Repeat the comparison under the normal workload. Watch the packet traces, the individual digits and the crests where waves overlap. Record which scene looked smoother or clearer alongside **Copy summary**. If a feature is unavailable, its row says so. Leave workstation settings as they are. Keep Canvas available if a future rollout encounters a blocked worker, unavailable WebGL2 or context loss.

For maintainers, `node tests/renderers.cjs http://127.0.0.1:8765/` uses the existing optional Playwright setup against the running profiler. It checks the normal comparison and simulates blocked features. Test the resulting images directly on a representative remote desktop before changing any site defaults.

## Renderer decision

**Use Canvas 2D for the globe, WebGL2 for the character waves when available and SVG for Particles.** Keep the 30 FPS target. The visual review favored the original Canvas globe and found WebGL2 clearer for Binary. The worker stays in the comparison. Wireframe now redraws its grid on each camera change, including slow rotation. A stationary grid remains cached while packets move.

Ship [the glyph batch](../../static/dashboard/glyph-batch.js) with [the ocean module](../../static/dashboard/tweaks.js). Binary, Matrix, Travelers and Sci-Fi share the renderer and retain their four waves. The browser submits the visible characters in one instanced draw. If setup fails, a texture fails to upload or the context is lost, the page switches to larger Canvas characters without reloading or changing saved preferences. It retries WebGL2 on a future page load. The normal check labels Binary rows **WebGL2** or **Larger**. A forced WebGL2 trial still reports **Unavailable** if it fails.

Run `node tests/ocean.cjs http://127.0.0.1:8000` against the Django preview for animation, theme and size changes, a blocked context, shader or texture failure and loss while paused. Confirm legibility of all four alphabets on target machines. The direct visual feedback so far covered Binary.

In one local check at 2560 × 1271 CSS pixels and 1× scale, the globe, Wireframe and WebGL2 Binary each drew 30 times per second. P95 draw times were 2.5, 1.5 and 1.2 ms respectively, with no callback gaps over 50 ms. That run did not reproduce the intermittent long gaps reported in a remote test. The changes to Wireframe address the cadence of the grid itself. A cached grid could previously stay still across multiple packet updates. Retest the filled globe over the actual connection.

### Earlier renderer comparison

The table shows one local automated run of the synthetic comparison on the `8d92a60` baseline. A test harness paced browser callbacks at approximately 30 Hz. Each scene ran for four measured seconds after warm-up at 2560 × 1271 CSS pixels and 1× scale. The built-in comparison uses the browser's actual callbacks. Treat these examples as interpretation aids. Measure each deployment separately.

| Scene | Draws/s | P95 spacing (ms) | Gaps > 50 ms | P95 main (ms) | P95 return (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Globe · Canvas | 30 | 39.1 | 0 | 7.0 | 7.0 |
| Globe · Worker | 30 | 40.1 | 0 | 0.1 | 8.7 |
| Binary · Canvas | 30 | 37.3 | 0 | 2.4 | 2.4 |
| Binary · WebGL2 | 30 | 36.5 | 0 | 0.8 | 0.8 |
| Binary · Larger | 30 | 37.2 | 0 | 1.7 | 1.7 |

The worker freed main-thread time. Its 0.1 ms figure covers dispatch alone. Completion of the worker round trip took longer than issuing the Canvas draw. WebGL2 reduced submission time while drawing the same characters. All five scenes met the redraw target. These browser measurements cannot identify a remote delivery bottleneck or establish what a viewer saw.

Reopen the decision if a representative workflow shows repeatable input delays, missed updates or poor readability. Compare one change at a time against Canvas in matched sessions. Record perceived clarity alongside timing and interaction results in the [review record](review-record.md). For a worker or WebGL2 change, demonstrate startup, recovery and a working fallback when the feature is unavailable. Keep ordinary use independent of workstation configuration changes.

## Login globe cost

The login page keeps Canvas 2D, 30 updates per second, the existing pixel budget, all markers and 24 active routes. The [painter](../../static/soctools_login/soctools.js) now rotates [prepared geometry](../../static/soctools_login/sphere.js) and fills the background dots together by color. Overlapping city lights still accumulate individually. The [simulation](../../static/soctools_login/routes.js) skips distant polygons before exact land checks. It uses the same great-circle weights for each arc and its packet. No new runtime package or user setting is required.

Two local runs per revision used the same headless Chrome, 2560 × 1271 CSS pixels at 1× and a 1411 × 1042 canvas. Each row shows the **range of the two runs**, in milliseconds per drawing update. The baseline is `858104a`. Each run discarded 20 updates and measured the next 100 per scene with identical camera positions and seeded routes.

| Camera and display | Previous mean | Updated mean | Previous P95 | Updated P95 |
| --- | ---: | ---: | ---: | ---: |
| Automatic rotation | 5.86–6.56 | 1.75 | 7.7–10.2 | 3.4–3.5 |
| Simulated drag over a full turn | 10.55–10.86 | 2.31–2.38 | 12.4–15.3 | 2.8–3.2 |
| Same turn in Wireframe | 8.05–8.35 | 1.20–1.25 | 10.8–12.7 | 1.6–1.7 |
| Fixed camera with moving packets | 0.76–0.77 | 0.47–0.53 | 0.8 | 0.7 |

To repeat, start `python tests/profile_render.py` in the checkout being measured. Run `node tests/globe-cost.cjs http://127.0.0.1:8765/` in a separate terminal with Playwright and Chromium available. Use the [same benchmark script](../../tests/globe-cost.cjs) from this revision for both checkouts. Restart the profiler between revisions. The benchmark drives the actual painter with synthetic timestamps and measures the synchronous drawing call. It excludes startup, remaining GPU work and remote delivery. Use **Start check** separately to measure normal browser pacing.

Run `node --test tests/globe.test.mjs` for route and geometry checks. Run `node tests/motion.cjs` against the Django preview to compare land masks with D3 at 32 camera positions and exercise pacing, holds and resume. The projection assumes the bundled rings and winding. Repeat those comparisons if the map changes. Check pole and rim detail, clustered lights, motion and dragging visually. Subpixel edges can differ after batching.

The [remote comparison](#remote-comparison) still measured 1,048 changed tiles per update for Original and 140 for Steady on this sample. The reduction in browser work leaves the same area of motion for a remote session to encode. Review perceived clarity over the actual connection before making a decision about Steady.

## Desktop and remote sessions

Use the same 30 FPS background target for everyone. No user needs to identify a remote session, change a workstation policy or select a quality tier. The browser has about 33 ms between updates at 30 Hz. Leave time for input, layout, compositing and other work.

- Ship [the shared clock](../../static/dashboard/motion.js) with both JavaScript modules. Preserve their relative imports and the module script tag in [the base template](../../templates/base.html). Release the templates and static files together. Restart any running preview or rendering check after a pull.
- Use browser animation timestamps for the globe and all four character patterns. Keep rotation, packet travel and wave speed independent of the refresh rate. Skip missed updates, stop canvas loops in a hidden tab and restart with a fresh clock. Keep the particle waves on stepped SVG transforms. Apply the budget only to decorative motion. Search, navigation and dialog controls remain independent.
- Reuse the filled terrain, dots and lighting between subpixel camera changes. Project the next coastline on a lighter frame during steady rotation. Check its position before reuse and discard it on resize. Keep sites and packets live on the foreground canvas. Keep Wireframe synchronized with each turn.
- Draw the wave symbols at their final backing size, with whole-pixel placement and space between trails. Preserve the existing resolution limits of 2× for both canvases and three million backing pixels for the globe. Avoid scaling the canvas with a CSS transform.

### Release checks

1. Run the [remote comparison](#remote-comparison) on a direct desktop and a representative managed remote session. Record unavailable evidence as unverified. Keep the same browser and viewport for each comparison. Include half-width desktops, 2560 × 1440 and a 3440 × 1440 ultrawide where supported. Use the normal workstation defaults.
2. At about 30 callbacks/s with a stable baseline, expect about 30 draws/s in both moving canvas scenes and zero in Globe paused and Binary still. On a faster screen the callback rate can exceed the redraw rate. Below 30 callbacks/s, expect fewer draws. Compare P95 draw and gaps over 50 ms against the same session before the change.
3. Watch the globe on refresh, drag, keyboard rotation, Wireframe and reset. Check fine strokes and moving wave crests against Still at the same scale. If a sharp local image becomes blocky only during remote motion, record that comparison separately. A full-resolution canvas can still lose detail in transit.
4. Run `node tests/motion.cjs http://127.0.0.1:8000` alongside the [browser walkthrough](../../README.md#verify-the-reference). This uses the same Playwright setup. It controls browser frame timestamps to check pacing, cache invalidation, visibility, long delays and Binary character size. A managed-session visual check is still needed.

Rendering runs in each browser with no per-frame server requests. For a rollout to 600 or more people, establish expected concurrent use and separately measure sign-in bursts, static file delivery, API traffic and tool execution on a representative test deployment. If sessions share a virtual desktop host, include simultaneous sessions in that test. A single-browser rendering check cannot establish service capacity.

## Reproduce the sample baseline

Run `python tests/measure_preview.py` in the prepared preview environment. The script uses Django's in-process test client with one warm-up and the median of 21 requests per route. These numbers are one local run with Django 6.0.3 and fictional fixtures. They exclude network transfer, static resources, report JSON, browser rendering, authentication and tool execution. Do not infer a meaningful patch-version performance difference from this sample.

| Response | HTML bytes | 3.13.3 median ms | 3.13.15 median ms |
| --- | ---: | ---: | ---: |
| Login | 9,154 | 1.06 | 1.04 |
| Analyst Tools | 34,254 | 3.24 | 3.12 |
| My teams | 24,731 | 1.54 | 1.58 |
| Admin Tools | 92,042 | 6.37 | 6.54 |
| Analytics | 56,888 | 2.16 | 2.25 |
| Audit Log | 56,882 | 2.13 | 2.21 |
| Users | 246,354 | 10.81 | 10.94 |

Users has the largest initial HTML response. Compare server paging and on-demand profile details at representative directory sizes. Measure the generated history request separately from report HTML. The preview loads it for administration and reuses a deterministic payload. Use scoped queries in the target.

## Inspect before changing

| Area | What the sample shows | What to establish in the target |
| --- | --- | --- |
| Lazy loading | An empty dialog receives content on open. Report history loads separately. | Trace first and repeat open, loading state, dismissal during fetch, cancellation, stale response, failure and retry. Retain existing loaders. |
| Caching | Compiled templates and synthetic history are reused. Sample edits live in temporary per-browser state. | Identify cache owner, key, scope, lifetime and invalidation. Test a role removal across tabs, instances and warm caches. Keep private responses isolated. |
| Type checking | The reference uses plain JavaScript. | Inspect the current build and contracts. If mismatches are recurring, pilot checks on a single boundary before considering broader change. |
| Web Workers | The [optional comparison](#compare-renderers) moves globe drawing to a worker. The preview keeps Canvas on the main thread. | Profile long tasks, drawing and heavy calculations separately. Compare serialization, latency, resource use and fallback on representative workstations. |
| End-to-end timing | The local script measures server rendering only. | Capture cold and warm sign-in to usable page, search to visible result, click to interactive tool and run to rendered result. Separate query, service wait, transfer and main-thread time. |

## Comparison record

Use the same data scale, role, build flags, viewport and device for both runs. Record revision, environment, interpreter, browser, sample count, median, tail latency where the sample supports it, bytes, error rate and the agreed acceptable change. Keep evidence private.

1. Measure Login at first load, refresh and after a background tab returns. Ensure the globe resumes after refresh, static imports resolve and hidden pages stop unnecessary drawing.
2. Measure a fast tool, a heavier tool and an app. Compare the live Binary ocean, Still and standard dialog opening. Check latency during search and a no-match recovery at 960 and 2560 pixels wide.
3. Repeat on an approved test deployment with representative worker counts, CPU and memory limits. Identify the actual build. Keep browser automation on a workstation or approved runner.
4. Record each regression with its cause or remaining uncertainty. Verify a reversible fallback such as standard modal opening. Recheck authorization and functional parity after cache or loading changes.
