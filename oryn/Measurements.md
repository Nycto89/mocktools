# Oryn rendering check

The glow is fixed across the demo, component and exports. Each of the four full-size waves carries a single row of digits, with dots below it. The compact header uses only dots.

## Local comparison

The baseline is an earlier Canvas-only build of Oryn with Glow selected. The revision keeps the same globe point density. It prepares the orbit geometry and globe grid ahead of time, groups globe points by color, and uses a single WebGL2 draw for the moving ocean. Canvas 2D takes over if WebGL2 fails. The clock targets 30 draws per second, skips missed draws and resets after a pause.

These are measurements from headless Chrome on Windows, one scene at a time with no other page content. Each scene had a 0.9-second warmup and a four-second sample. Times are in milliseconds of synchronous CPU work per draw. The mobile-sized run used a 2× pixel ratio and the others used 1×. The replying trial used the built-in silent pulse. The final column shows separate trials with WebGL disabled. A dash means no separate fallback timing was recorded for that size.

| Viewport | Scene | Prior mean | New mean | Reduction | New P95 | Draws/s | Canvas mean |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2560 × 1271 | Opening | 5.95 | 1.89 | 68% | 2.70 | 30.0 | 5.40 |
| 2560 × 1271 | Chat header | 1.92 | 1.06 | 45% | 1.40 | 30.0 | 1.58 |
| 2560 × 1271 | Replying | 2.08 | 1.07 | 49% | 1.40 | 30.0 | 1.68 |
| 1440 × 900 | Opening | 4.18 | 1.93 | 54% | 2.50 | 30.0 | — |
| 1440 × 900 | Chat header | 1.61 | 1.00 | 38% | 1.30 | 30.0 | — |
| 1440 × 900 | Replying | 1.66 | 1.13 | 32% | 1.50 | 30.0 | — |
| 960 × 980 | Opening | 3.59 | 1.90 | 47% | 2.40 | 30.0 | 2.97 |
| 960 × 980 | Chat header | 1.46 | 0.92 | 37% | 1.20 | 30.0 | 1.09 |
| 960 × 980 | Replying | 1.57 | 0.95 | 39% | 1.30 | 30.0 | 1.17 |
| 390 × 844 | Opening | 2.02 | 1.25 | 38% | 1.70 | 30.0 | — |
| 390 × 844 | Chat header | 0.53 | 0.36 | 33% | 0.50 | 30.0 | — |
| 390 × 844 | Replying | 0.58 | 0.39 | 33% | 0.50 | 30.0 | — |

No measured moving scene had a draw interval longer than 50 ms. **Performance.html** also confirmed zero steady draws in the one-second paused sample. Its replying scene uses the same built-in pulse as the component.

## What was verified

- The crest check counted exactly 121 digit positions per color at 1440 × 900 across 36 sampled frames. Each wave used the same trail formula. The WebGL2 ocean issued one draw per frame.
- A forced context loss switched the ocean to Canvas 2D without losing the glow, animation position or page controls.
- The fixed core was compared with the preceding Glow option at six sizes in all four chat states. The mean absolute difference was below 0.001 per color or alpha channel on a 0–255 scale.
- Replaying one minute of synthetic callbacks at 30, 30.1, 60, 90, 120, 144, 165 and 240 Hz, plus a 30 Hz sequence with ±10 ms jitter, added no intervals above 50 ms relative to the input.

## Scope

These measurements exclude initial loading, GPU completion, other work on a Mocktools page, remote desktop encoding and the viewer’s display. They do not predict end-to-end latency. To compare your environment, extract the kit and open **Performance.html** beside **oryn.js**. Run the same check on the workstation and in the remote session using the same window size and zoom.
