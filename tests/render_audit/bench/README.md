# Optional renderer benchmarks

Use the [offline detail page](../../render_check/detail.html) for visual review. These scripts reproduce the engineering measurements on a synthetic login or dashboard. They print JSON lines to standard output. They write no files and send no results.

Use the preview Python environment, Node.js, Playwright and its Chromium build. Set `CHROME_PATH` to an installed Chrome executable to use that browser instead. Use locally approved packages. No new dependency is required for the app or the visual comparison.

From the checkout root start `python tests/profile_render.py`. In a second PowerShell window at the same root run the following. Use the loopback URL printed by the server without a trailing slash.

```powershell
$bench = "tests/render_audit/bench/bench.cjs"
$url = "http://127.0.0.1:8765"
node $bench $url live 960 app loginTrial wave waveTrial
node $bench $url live 2560 detail candidate candidatewave detailwave
node $bench $url live 2560 full native batch direct crop optimized
node $bench $url layers 2560 native noLights noMarkers noField noTraffic noGrid noBorders stillMap
node $bench $url layers 2560 wave waveNoTextChange waveNoTrails waveNoCrests
```

Use widths 960, 1440, 1920, 2560 or 3440. Heights are 980 at 960, 900 at 1440 and 1271 elsewhere. Scale is 1×. Repeat in reverse order and compare like scenes. Keep the test workload stable.

| Mode | What changes |
| --- | --- |
| `app`, `wave` | Original login and Binary in the site fixtures. |
| `loginTrial`, `waveTrial` | Candidate app modules including the revised clock. |
| `wire`, `wirefix` | Wireframe before and after rim clipping with the original clock. |
| `full`, `native` | Repaint terrain each turn using Canvas or WebGL2. |
| `batch`, `direct`, `crop`, `optimized` | In order, batch city lights, add direct compositing, test batching plus cropping alone, then combine all three. |
| `cachedgpu`, `cachedall` | Preserve the terrain cache with WebGL2 land alone or with lights batched. |
| `wavefast` | Candidate wave math with the original clock. |
| `halfSpeed`, `waveHalfSpeed` | Halve automatic speed in the optimized globe and ocean experiments. |
| `detail`, `detailwave` | Previous standalone globe and ocean. |
| `candidate`, `candidatewave` | Revised standalone globe and ocean. Append `50` to any standalone mode to select C. |

The harness intercepts the differing modules in Playwright. The original scripts, [candidate scripts](../candidate/) and a [small text delta](baseline.json) compare both renderers in a shallow clone. [Fixture checks](fixtures.cjs) confirm that the offline map matches the preview, replace it with a placeholder for both SHA-256 checks after CRLF normalization, then restore the same map to both versions. The [office city selection](../../../docs/handoff/rendering/README.md#office-cities) applies to both sides. Use revision `ba77307` for the archived 366-city workload.

## Reading results

- `live` warms up for 900 ms, then measures roughly four seconds. `draws` and `raf` are rates per second. `mean` and `p95` estimate work submitted in milliseconds. `long` counts draw intervals over 50 ms. The site timer wraps drawing. Standalone timings start at canvas clear and end at the next microtask. Compare within the same fixture. GPU completion and remote display delivery are unmeasured.
- `layers` advances 60 controlled transitions at 30 Hz and reads back only the canvas. A pixel counts as changed when any RGB channel differs by at least 8. A 16 × 16 tile counts when any of its pixels changed. The globe omissions use `native` as their reference. The ocean omissions use `wave`. Additional isolation modes are `slow`, `noOverlay`, `waveSlow` and `waveStillPositions`.
- `pixels` uses the composited page crop, including styling. It needs Node's `pngjs` and FFmpeg with libx264 on PATH or at `FFMPEG_PATH`. It compares 29 transitions across 30 frames and reports encoded bytes including a keyframe. The clip exists only in memory. Compression is a proxy, and actual remote client quality must be judged separately.

```powershell
node $bench $url pixels 2560 app optimized halfSpeed wavefast waveHalfSpeed
```

## Optional Three.js comparison

Only `three` and `threeFast` need Three.js r187. Use locally installed `three@0.187.0` or set `THREE_BUILD` to the directory containing `three.module.js` and `three.core.js`. The harness supplies both files locally. It checks the revision, draw count and point count. Compare `three` against `native` for land alone, then `threeFast` against `optimized` for the full batch and cropped surface.

```powershell
node $bench $url live 2560 threeFast optimized native three three native optimized threeFast
```
